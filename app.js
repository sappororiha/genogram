// ジェノグラムアプリのメインロジック
const canvas = document.getElementById('canvas');
const editPanel = document.getElementById('editPanel');

// 状態管理
let state = {
    persons: [],
    relations: [],
    mode: 'select', // 'select' or 'connect'
    selectedPerson: null,
    connectingFrom: null,
    idCounter: 0,
    dragOffset: { x: 0, y: 0 }
};

// 人物を追加
function addPerson(gender) {
    const id = ++state.idCounter;
    const person = {
        id: id,
        gender: gender,
        name: '',
        age: '',
        status: 'alive',
        note: '',
        x: 100 + Math.random() * 500,
        y: 100 + Math.random() * 300
    };
    
    state.persons.push(person);
    renderPerson(person);
}

// 人物を描画
function renderPerson(person) {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.classList.add('person', person.gender);
    g.dataset.id = person.id;
    g.setAttribute('transform', `translate(${person.x}, ${person.y})`);
    
    if (person.status === 'deceased') {
        g.classList.add('deceased');
    }
    
    // 男性は四角、女性は丸
    if (person.gender === 'male') {
        const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        rect.setAttribute('x', '-25');
        rect.setAttribute('y', '-25');
        rect.setAttribute('width', '50');
        rect.setAttribute('height', '50');
        g.appendChild(rect);
        
        // 死亡の場合はX印
        if (person.status === 'deceased') {
            addDeceasedMark(g, 'rect');
        }
    } else {
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('r', '25');
        g.appendChild(circle);
        
        if (person.status === 'deceased') {
            addDeceasedMark(g, 'circle');
        }
    }
    
    // 名前ラベル
    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.classList.add('person-name');
    text.setAttribute('y', '45');
    text.textContent = person.name || '(名前未設定)';
    g.appendChild(text);
    
    // イベント設定
    setupPersonEvents(g);
    
    canvas.appendChild(g);
}

// 死亡マークを追加
function addDeceasedMark(g, shape) {
    const line1 = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    const line2 = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    
    line1.setAttribute('x1', '-30');
    line1.setAttribute('y1', '-30');
    line1.setAttribute('x2', '30');
    line1.setAttribute('y2', '30');
    line1.setAttribute('stroke', '#333');
    line1.setAttribute('stroke-width', '2');
    
    line2.setAttribute('x1', '30');
    line2.setAttribute('y1', '-30');
    line2.setAttribute('x2', '-30');
    line2.setAttribute('y2', '30');
    line2.setAttribute('stroke', '#333');
    line2.setAttribute('stroke-width', '2');
    
    g.appendChild(line1);
    g.appendChild(line2);
}

// 人物のイベント設定
function setupPersonEvents(g) {
    let isDragging = false;
    
    g.addEventListener('mousedown', (e) => {
        const id = parseInt(g.dataset.id);
        const person = state.persons.find(p => p.id === id);
        
        if (state.mode === 'connect') {
            if (!state.connectingFrom) {
                state.connectingFrom = person;
                g.classList.add('selected');
            } else if (state.connectingFrom.id !== id) {
                createRelation(state.connectingFrom, person);
                document.querySelector('.person.selected')?.classList.remove('selected');
                state.connectingFrom = null;
            }
        } else {
            // 選択モード
            selectPerson(person, g);
            isDragging = true;
            const rect = canvas.getBoundingClientRect();
            state.dragOffset = {
                x: e.clientX - rect.left - person.x,
                y: e.clientY - rect.top - person.y
            };
        }
    });
    
    canvas.addEventListener('mousemove', (e) => {
        if (isDragging && state.selectedPerson) {
            const rect = canvas.getBoundingClientRect();
            state.selectedPerson.x = e.clientX - rect.left - state.dragOffset.x;
            state.selectedPerson.y = e.clientY - rect.top - state.dragOffset.y;
            g.setAttribute('transform', `translate(${state.selectedPerson.x}, ${state.selectedPerson.y})`);
            updateRelationLines();
        }
    });
    
    document.addEventListener('mouseup', () => {
        isDragging = false;
    });
}

// 人物を選択
function selectPerson(person, element) {
    document.querySelectorAll('.person.selected').forEach(el => el.classList.remove('selected'));
    element.classList.add('selected');
    state.selectedPerson = person;
    
    // 編集パネルを表示
    document.getElementById('personName').value = person.name;
    document.getElementById('personAge').value = person.age;
    document.getElementById('personStatus').value = person.status;
    document.getElementById('personNote').value = person.note;
    editPanel.classList.remove('hidden');
}

// 人物情報を更新
function updatePerson() {
    if (!state.selectedPerson) return;
    
    state.selectedPerson.name = document.getElementById('personName').value;
    state.selectedPerson.age = document.getElementById('personAge').value;
    state.selectedPerson.status = document.getElementById('personStatus').value;
    state.selectedPerson.note = document.getElementById('personNote').value;
    
    // 再描画
    const g = document.querySelector(`.person[data-id="${state.selectedPerson.id}"]`);
    g.remove();
    renderPerson(state.selectedPerson);
    updateRelationLines();
}

// 人物を削除
function deletePerson() {
    if (!state.selectedPerson) return;
    
    const id = state.selectedPerson.id;
    state.persons = state.persons.filter(p => p.id !== id);
    state.relations = state.relations.filter(r => r.from !== id && r.to !== id);
    
    document.querySelector(`.person[data-id="${id}"]`).remove();
    editPanel.classList.add('hidden');
    state.selectedPerson = null;
    updateRelationLines();
}

// 関係線を作成
function createRelation(from, to) {
    const relationType = document.querySelector('input[name="relation"]:checked').value;
    
    const relation = {
        from: from.id,
        to: to.id,
        type: relationType
    };
    
    state.relations.push(relation);
    renderRelationLine(relation);
}

// 関係線を描画
function renderRelationLine(relation) {
    const fromPerson = state.persons.find(p => p.id === relation.from);
    const toPerson = state.persons.find(p => p.id === relation.to);
    
    if (!fromPerson || !toPerson) return;
    
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.classList.add('relation-line', relation.type);
    line.dataset.from = relation.from;
    line.dataset.to = relation.to;
    
    line.setAttribute('x1', fromPerson.x);
    line.setAttribute('y1', fromPerson.y);
    line.setAttribute('x2', toPerson.x);
    line.setAttribute('y2', toPerson.y);
    
    //