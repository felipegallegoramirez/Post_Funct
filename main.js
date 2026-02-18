// --- State Management ---
let blocks = [
    { id: generateId(), type: 'title', content: 'Minimalismo Digital', level: 1, isHidden: false },
    { id: generateId(), type: 'paragraph', content: 'Menos es más. El diseño limpio mejora la lectura.', isHidden: false },
    { id: generateId(), type: 'flipcard', front: 'Concepto Clave', back: 'La simplicidad es la máxima sofisticación.', isHidden: true }
];

let isPreview = false;
let activeMenu = false;

// --- Configuration System ---
let editorConfig = {
    allowAdd: true,          // Permite agregar bloques en general
    allowDelete: true,       // Permite eliminar bloques
    allowMove: true,         // Permite mover bloques (reordenar)
    allowEdit: true,         // Permite editar el contenido de los bloques
    showPublish: true,       // Muestra el botón de publicar
    showImport: true,        // Muestra opciones de importación
    showExport: true,        // Muestra opciones de exportación
    showConfig: true,        // Muestra el botón de configuración (engranaje)
    lockLayout: false,       // MODO MAESTRO: Bloquea añadir, eliminar y mover en un solo paso
    allowedItems: [          // Items específicos que se pueden agregar
        'title', 'paragraph', 'image', 'video', 'youtube',
        'quote', 'callout', 'flipcard', 'code', 'table', 'custom', 'divider'
    ]
};

// --- DOM References ---
const blocksContainer = document.getElementById('blocks-container');
const previewContainer = document.getElementById('preview-container');
const editorView = document.getElementById('editor-view');
const previewView = document.getElementById('preview-view');
const fabTrigger = document.getElementById('fab-trigger');
const fabMenu = document.getElementById('fab-menu');
const previewBtn = document.getElementById('preview-btn');
const jsonModal = document.getElementById('json-modal');
const jsonTextarea = document.getElementById('json-textarea');

// --- Utils ---
function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

function getYoutubeId(url) {
    if (!url) return null;
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? match[2] : null;
}

function insertTag(id, tag, styleValue = null) {
    const textarea = document.querySelector(`textarea[data-id="${id}"]`);
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;
    const selectedText = text.substring(start, end);

    let replacement = '';
    if (tag === 'bold') replacement = `<b>${selectedText}</b>`;
    else if (tag === 'italic') replacement = `<i>${selectedText}</i>`;
    else if (tag === 'color') replacement = `<span style="color: ${styleValue}">${selectedText}</span>`;

    const newText = text.substring(0, start) + replacement + text.substring(end);
    textarea.value = newText;
    updateBlockContent(id, newText);

    // Restore focus and selection
    textarea.focus();
    const newPos = start + replacement.length;
    textarea.setSelectionRange(newPos, newPos);
}

function parseCSV(text) {
    if (!text) return [];
    return text.trim().split('\n').map(row => row.split(','));
}

// --- Block Operations ---
function addBlock(type) {
    if (!editorConfig.allowAdd || editorConfig.lockLayout) return;
    if (!editorConfig.allowedItems.includes(type)) {
        console.warn(`Block type "${type}" is not allowed in current configuration.`);
        return;
    }
    const newBlock = { id: generateId(), type, content: '', isHidden: false };
    if (type === 'title') newBlock.level = 1;
    if (['gallery', 'carousel'].includes(type)) newBlock.images = [];
    if (type === 'quote') newBlock.author = '';
    if (type === 'link') { newBlock.url = ''; newBlock.title = ''; newBlock.description = ''; }
    if (['image', 'video', 'youtube'].includes(type)) { newBlock.src = ''; newBlock.caption = ''; newBlock.url = ''; }
    if (type === 'callout') { newBlock.title = ''; newBlock.variant = 'info'; }
    if (type === 'flipcard') { newBlock.front = ''; newBlock.back = ''; }
    if (type === 'custom') {
        newBlock.customType = 'tipo_dato';
        newBlock.customValue = '';
        newBlock.canEditType = true; // Nuevo campo interno
    }

    blocks.push(newBlock);
    render();
    toggleMenu(false);
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
}

function removeBlock(id) {
    if (confirm('¿Estás seguro de que quieres eliminar este bloque?')) {
        blocks = blocks.filter(b => b.id !== id);
        render();
    }
}

function updateBlock(id, updates) {
    blocks = blocks.map(b => b.id === id ? { ...b, ...updates } : b);
    // Note: We don't always re-render everything to keep focus, 
    // but some changes (like type/level) DO need a full render.
}

function moveBlock(index, direction) {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === blocks.length - 1) return;

    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    [blocks[index], blocks[targetIndex]] = [blocks[targetIndex], blocks[index]];
    render();
}

function toggleHidden(id) {
    blocks = blocks.map(b => b.id === id ? { ...b, isHidden: !b.isHidden } : b);
    render();
}

// --- Rendering ---
function render() {
    if (isPreview) {
        editorView.classList.add('hidden');
        previewView.classList.remove('hidden');
        renderPreview();
    } else {
        editorView.classList.remove('hidden');
        previewView.classList.add('hidden');
        renderEditor();
    }
    lucide.createIcons();
}

function renderEditor() {
    blocksContainer.innerHTML = '';
    if (blocks.length === 0) {
        blocksContainer.innerHTML = `
            <div style="text-align: center; padding: 4rem 2rem; color: #a1a1aa; border: 2px dashed #f4f4f5; border-radius: 1rem; background: #fafafa;">
                <p style="font-size: 1.125rem; margin-bottom: 0.5rem;">Lienzo vacío</p>
                <p style="font-size: 0.875rem;">Usa el botón floating para empezar.</p>
            </div>
        `;
        return;
    }

    blocks.forEach((block, index) => {
        const blockEl = document.createElement('div');
        blockEl.className = `block-editor ${block.isHidden ? 'is-hidden' : ''}`;
        blockEl.innerHTML = `
            <div class="block-type-tag">${block.type}</div>
            <div class="block-controls">
                <button class="btn btn-ghost btn-icon" onclick="toggleHidden('${block.id}')" title="${block.isHidden ? 'Mostrar' : 'Ocultar'}" ${!editorConfig.allowEdit ? 'style="display:none"' : ''}>
                    <i data-lucide="${block.isHidden ? 'eye-off' : 'eye'}" style="width: 16px; height: 16px;"></i>
                </button>
                <div style="width: 1px; height: 16px; background: #e4e4e7; margin: 0 4px; ${(!editorConfig.allowEdit || !editorConfig.allowMove || editorConfig.lockLayout) ? 'display:none' : ''}"></div>
                <button class="btn btn-ghost btn-icon" onclick="moveBlock(${index}, 'up')" ${index === 0 || !editorConfig.allowMove || editorConfig.lockLayout ? 'disabled' : ''} ${!editorConfig.allowMove || editorConfig.lockLayout ? 'style="display:none"' : ''}>
                    <i data-lucide="move-up" style="width: 16px; height: 16px;"></i>
                </button>
                <button class="btn btn-ghost btn-icon" onclick="moveBlock(${index}, 'down')" ${index === blocks.length - 1 || !editorConfig.allowMove || editorConfig.lockLayout ? 'disabled' : ''} ${!editorConfig.allowMove || editorConfig.lockLayout ? 'style="display:none"' : ''}>
                    <i data-lucide="move-down" style="width: 16px; height: 16px;"></i>
                </button>
                <button class="btn btn-ghost btn-icon hover-red" onclick="removeBlock('${block.id}')" title="Eliminar" ${!editorConfig.allowDelete || editorConfig.lockLayout ? 'style="display:none"' : ''}>
                    <i data-lucide="trash-2" style="width: 16px; height: 16px;"></i>
                </button>
            </div>
            <div class="block-content" style="margin-top: 2rem;">
                ${renderBlockInputs(block)}
            </div>
        `;
        blocksContainer.appendChild(blockEl);
    });
}

function renderBlockInputs(block) {
    switch (block.type) {
        case 'title':
            return `
                <div class="flex">
                    <div class="level-picker">
                        ${[1, 2, 3, 4].map(l => `
                            <button class="level-btn ${block.level === l ? 'active' : ''}" 
                                onclick="updateBlockType('${block.id}', ${l})"
                                ${!editorConfig.allowEdit ? 'disabled' : ''}>H${l}</button>
                        `).join('')}
                    </div>
                    <input type="text" class="block-input title-input h${block.level}-input" 
                        value="${block.content}" 
                        ${!editorConfig.allowEdit ? 'readonly' : ''}
                        oninput="updateBlockContent('${block.id}', this.value)" 
                        placeholder="Título H${block.level}">
                </div>
            `;
        case 'paragraph':
            return `
                <div class="rich-text-toolbar" style="display: flex; gap: 0.5rem; margin-bottom: 0.5rem; padding-bottom: 0.5rem; border-bottom: 1px solid #f4f4f5;">
                    <button class="btn btn-ghost btn-icon" onclick="insertTag('${block.id}', 'bold')" title="Negrita">
                        <i data-lucide="bold" style="width: 14px; height: 14px;"></i>
                    </button>
                    <button class="btn btn-ghost btn-icon" onclick="insertTag('${block.id}', 'italic')" title="Cursiva">
                        <i data-lucide="italic" style="width: 14px; height: 14px;"></i>
                    </button>
                    <div style="width: 1px; height: 14px; background: #e4e4e7; margin: 0 4px; align-self: center;"></div>
                    <div style="display: flex; gap: 4px; align-items: center;">
                        ${['#EF4444', '#3B82F6', '#10B981', '#F59E0B', '#6B7280'].map(c => `
                            <button onclick="insertTag('${block.id}', 'color', '${c}')" 
                                style="width: 18px; height: 18px; border-radius: 50%; background: ${c}; border: 1px solid rgba(0,0,0,0.1); cursor: pointer; transition: transform 0.1s;"
                                onmouseover="this.style.transform='scale(1.2)'" onmouseout="this.style.transform='scale(1)'"></button>
                        `).join('')}
                    </div>
                </div>
                <textarea class="block-input paragraph-input" data-id="${block.id}"
                    oninput="updateBlockContent('${block.id}', this.value)" 
                    placeholder="Escribe tu historia aquí...">${block.content}</textarea>
            `;
        case 'custom':
            return `
                <div style="background: #f9fafb; padding: 1.25rem; border-radius: 0.75rem; border: 1px dashed #d1d5db;">
                    <div style="display: flex; items-center; gap: 0.5rem; margin-bottom: 1rem; color: #6b7280; font-size: 0.625rem; font-weight: 700; text-transform: uppercase;">
                        <i data-lucide="terminal" style="width: 14px; height: 14px;"></i> Componente Personalizado
                    </div>
                    <div style="display: grid; gap: 1rem;">
                        <div>
                            <label style="font-size: 0.625rem; font-weight: 700; color: #9ca3af; text-transform: uppercase; margin-bottom: 0.25rem; display: block;">Tipo / Etiqueta</label>
                            <input type="text" class="block-input" 
                                style="background: ${block.canEditType !== false ? 'white' : '#f3f4f6'}; border: 1px solid #e4e4e7; border-radius: 0.5rem; padding: 0.5rem; font-family: monospace; font-size: 0.75rem; color: ${block.canEditType !== false ? 'inherit' : '#9ca3af'}; cursor: ${block.canEditType !== false ? 'text' : 'not-allowed'};"
                                ${block.canEditType !== false ? '' : 'readonly'}
                                oninput="updateBlockField('${block.id}', 'customType', this.value)" 
                                value="${block.customType || ''}" 
                                placeholder="ej. mapa, widget...">
                            ${block.canEditType === false ? '<span style="font-size: 10px; color: #ef4444; margin-top: 4px; display: block;">Campo bloqueado</span>' : ''}
                        </div>
                        <div>
                            <label style="font-size: 0.625rem; font-weight: 700; color: #9ca3af; text-transform: uppercase; margin-bottom: 0.25rem; display: block;">Valor / Configuración</label>
                            <textarea class="block-input" style="background: white; border: 1px solid #e4e4e7; border-radius: 0.5rem; padding: 0.5rem; font-family: monospace; font-size: 0.75rem; min-height: 80px;"
                                oninput="updateBlockField('${block.id}', 'customValue', this.value)" placeholder="JSON o valor...">${block.customValue || ''}</textarea>
                        </div>
                    </div>
                </div>
            `;
        case 'flipcard':
            return `
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; background: #f9fafb; padding: 1rem; border-radius: 0.5rem;">
                    <div>
                        <label style="font-size: 0.625rem; font-weight: 700; color: #71717a; text-transform: uppercase; margin-bottom: 0.5rem; display: block;">Frente</label>
                        <textarea class="block-input" style="background: white; border: 1px solid #e4e4e7; border-radius: 0.5rem; padding: 0.75rem; font-size: 0.875rem;" 
                            oninput="updateBlockField('${block.id}', 'front', this.value)" placeholder="Frente de la tarjeta">${block.front || ''}</textarea>
                    </div>
                    <div>
                        <label style="font-size: 0.625rem; font-weight: 700; color: #71717a; text-transform: uppercase; margin-bottom: 0.5rem; display: block;">Reverso</label>
                        <textarea class="block-input" style="background: white; border: 1px solid #e4e4e7; border-radius: 0.5rem; padding: 0.75rem; font-size: 0.875rem;" 
                            oninput="updateBlockField('${block.id}', 'back', this.value)" placeholder="Reverso de la tarjeta">${block.back || ''}</textarea>
                    </div>
                </div>
            `;
        case 'quote':
            return `
                <div style="background: #f9fafb; padding: 1rem; border-radius: 0.5rem; border-left: 4px solid black;">
                    <textarea class="block-input" style="font-size: 1.25rem; font-style: italic; font-family: var(--font-serif);" 
                        oninput="updateBlockContent('${block.id}', this.value)" placeholder="Cita...">${block.content}</textarea>
                    <input type="text" class="block-input" style="font-size: 0.875rem; color: #71717a; margin-top: 0.5rem;" 
                        oninput="updateBlockField('${block.id}', 'author', this.value)" value="${block.author || ''}" placeholder="— Autor">
                </div>
            `;
        case 'image':
        case 'video':
            return `
                <div style="background: #f9fafb; padding: 1rem; border-radius: 0.5rem;">
                    <label style="font-size: 0.625rem; font-weight: 700; color: #71717a; text-transform: uppercase; margin-bottom: 0.5rem; display: block;">URL del recurso</label>
                    <input type="text" class="block-input" style="background: white; border: 1px solid #e4e4e7; border-radius: 0.5rem; padding: 0.5rem; font-size: 0.875rem; margin-bottom: 0.5rem;"
                        oninput="updateBlockField('${block.id}', 'src', this.value)" value="${block.src || ''}" placeholder="https://...">
                    <input type="text" class="block-input" style="font-size: 0.75rem; text-align: center; color: #a1a1aa;" 
                        oninput="updateBlockField('${block.id}', 'caption', this.value)" value="${block.caption || ''}" placeholder="Pie de foto / Leyenda">
                </div>
            `;
        case 'youtube':
            return `
                <div style="background: #f9fafb; padding: 1rem; border-radius: 0.5rem;">
                    <label style="font-size: 0.625rem; font-weight: 700; color: #71717a; text-transform: uppercase; margin-bottom: 0.5rem; display: block;">URL de YouTube</label>
                    <input type="text" class="block-input" style="background: white; border: 1px solid #e4e4e7; border-radius: 0.5rem; padding: 0.5rem; font-size: 0.875rem; margin-bottom: 0.5rem;"
                        oninput="updateBlockField('${block.id}', 'url', this.value)" value="${block.url || ''}" placeholder="https://youtube.com/watch?v=...">
                    <input type="text" class="block-input" style="font-size: 0.75rem; text-align: center; color: #a1a1aa;" 
                        oninput="updateBlockField('${block.id}', 'caption', this.value)" value="${block.caption || ''}" placeholder="Leyenda del video">
                </div>
            `;
        case 'callout':
            return `
                <div style="border-radius: 0.5rem; overflow: hidden; border: 1px solid #e4e4e7;">
                    <div style="display: flex; gap: 0.5rem; padding: 0.5rem; background: #f9fafb; border-bottom: 1px solid #e4e4e7;">
                        ${['info', 'warning', 'success', 'neutral'].map(v => `
                            <button onclick="updateBlockField('${block.id}', 'variant', '${v}')" 
                                style="padding: 0.25rem 0.5rem; border-radius: 1rem; font-size: 0.625rem; font-weight: 700; border: none; cursor: pointer;
                                background: ${block.variant === v ? '#000' : '#fff'}; color: ${block.variant === v ? '#fff' : '#71717a'}; border: 1px solid #e4e4e7;">
                                ${v.toUpperCase()}
                            </button>
                        `).join('')}
                    </div>
                    <div style="padding: 1rem;">
                        <input type="text" class="block-input" style="font-weight: 700; margin-bottom: 0.5rem;" 
                            oninput="updateBlockField('${block.id}', 'title', this.value)" value="${block.title || ''}" placeholder="Título del aviso">
                        <textarea class="block-input" style="font-size: 0.875rem;" 
                            oninput="updateBlockContent('${block.id}', this.value)" placeholder="Contenido...">${block.content}</textarea>
                    </div>
                </div>
            `;
        case 'code':
            return `
                <textarea class="block-input" style="background: #1e1e1e; color: #d4d4d4; font-family: monospace; padding: 1rem; border-radius: 0.5rem; min-height: 120px;" 
                    oninput="updateBlockContent('${block.id}', this.value)" placeholder="// escribe tu código aquí...">${block.content}</textarea>
            `;
        case 'divider':
            return `<div style="height: 1px; background: #e4e4e7; width: 100%; margin: 1rem 0;"></div>`;
        case 'table':
            return `
                <div style="background: #f9fafb; padding: 1rem; border-radius: 0.5rem;">
                    <p style="font-size: 0.625rem; font-weight: 700; color: #71717a; margin-bottom: 0.5rem;">TABLA (CSV: Col1, Col2...)</p>
                    <textarea class="block-input" style="background: white; border: 1px solid #e4e4e7; border-radius: 0.5rem; padding: 0.5rem; font-family: monospace; font-size: 0.75rem; min-height: 100px;" 
                        oninput="updateBlockContent('${block.id}', this.value)" placeholder="Encabezado1, Encabezado2\nDato1, Dato2">${block.content}</textarea>
                </div>
            `;
        default:
            return `<div style="color: #a1a1aa; font-style: italic;">Editor no implementado para ${block.type}</div>`;
    }
}

function renderPreview() {
    previewContainer.innerHTML = '';
    blocks.forEach(block => {
        const wrapper = document.createElement('div');
        wrapper.className = 'view-wrapper';

        if (block.isHidden) {
            wrapper.className = 'spoiler-wrapper';
            wrapper.innerHTML = `
                <div class="spoiler-content-blurred">${renderViewElement(block)}</div>
                <div class="spoiler-overlay" onclick="revealSpoiler(this)">
                    <div class="spoiler-btn">
                        <i data-lucide="eye-off" style="width: 16px; height: 16px;"></i>
                        <span>Contenido oculto</span>
                    </div>
                </div>
            `;
        } else {
            wrapper.innerHTML = renderViewElement(block);
        }
        previewContainer.appendChild(wrapper);
    });
}

function renderViewElement(block) {
    switch (block.type) {
        case 'title':
            return `<h${block.level} class="view-element view-title-${block.level}">${block.content}</h${block.level}>`;
        case 'paragraph':
            const p = document.createElement('div');
            p.className = 'view-element view-paragraph';
            p.innerHTML = block.content;
            return p.outerHTML;
        case 'custom':
            return `
                <div class="view-element" style="background: #f9fafb; padding: 1.5rem; border-radius: 0.75rem; border: 1px dashed #cbd5e1; font-family: monospace; font-size: 0.8125rem;">
                    <div style="display: flex; items-center; gap: 0.5rem; margin-bottom: 0.75rem; color: #94a3b8; font-weight: 700; text-transform: uppercase; font-size: 0.625rem;">
                        <i data-lucide="terminal" style="width: 12px; height: 12px;"></i> Personalizado: ${block.customType || 'Sin tipo'}
                    </div>
                    <div style="color: #334155; white-space: pre-wrap;">${block.customValue || 'Sin valor'}</div>
                </div>
            `;
        case 'quote':
            return `
                <figure class="view-element view-quote">
                    <blockquote>"${block.content}"</blockquote>
                    ${block.author ? `<figcaption>— ${block.author}</figcaption>` : ''}
                </figure>
            `;
        case 'flipcard':
            return `
                <div class="view-element flip-card" onclick="this.classList.toggle('is-flipped')">
                    <div class="flip-card-inner">
                        <div class="flip-card-front">
                            <h3 style="font-family: var(--font-serif); font-weight: 700; font-size: 1.5rem;">${block.front || 'Frente'}</h3>
                            <p style="font-size: 0.75rem; color: #a1a1aa; text-transform: uppercase; margin-top: 1rem;">Toca para voltear</p>
                        </div>
                        <div class="flip-card-back">
                            <p style="font-family: var(--font-serif); font-size: 1.25rem;">${block.back || 'Reverso'}</p>
                        </div>
                    </div>
                </div>
            `;
        case 'image':
            return `
                <div class="view-element">
                    <img src="${block.src || 'https://via.placeholder.com/800x400'}" style="width: 100%; border-radius: 0.75rem; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
                    ${block.caption ? `<p style="text-align: center; color: #6b7280; font-size: 0.875rem; font-style: italic; margin-top: 0.75rem;">${block.caption}</p>` : ''}
                </div>
            `;
        case 'youtube':
            const vidId = getYoutubeId(block.url);
            return `
                <div class="view-element">
                    <div style="position: relative; padding-bottom: 56.25%; height: 0; border-radius: 0.75rem; overflow: hidden; background: #000;">
                        ${vidId ? `<iframe style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; border: none;" 
                            src="https://www.youtube.com/embed/${vidId}" allowfullscreen></iframe>` : ''}
                    </div>
                    ${block.caption ? `<p style="text-align: center; color: #6b7280; font-size: 0.875rem; font-style: italic; margin-top: 0.75rem;">${block.caption}</p>` : ''}
                </div>
            `;
        case 'callout':
            const colors = {
                info: { bg: '#eff6ff', border: '#3b82f6', text: '#1e40af' },
                warning: { bg: '#fffbeb', border: '#f59e0b', text: '#92400e' },
                success: { bg: '#f0fdf4', border: '#22c55e', text: '#166534' },
                neutral: { bg: '#f9fafb', border: '#6b7280', text: '#111827' }
            };
            const variant = colors[block.variant || 'info'];
            return `
                <div class="view-element" style="background: ${variant.bg}; border-left: 4px solid ${variant.border}; padding: 1.5rem; border-radius: 0 0.5rem 0.5rem 0;">
                    ${block.title ? `<strong style="display: block; margin-bottom: 0.5rem; color: ${variant.text};">${block.title}</strong>` : ''}
                    <div style="color: ${variant.text}; line-height: 1.6;">${block.content}</div>
                </div>
            `;
        case 'code':
            return `
                <div class="view-element" style="background: #1e1e1e; color: #d4d4d4; padding: 1.5rem; border-radius: 0.75rem; overflow-x: auto; box-shadow: 0 10px 20px rgba(0,0,0,0.1);">
                    <pre style="font-family: monospace; font-size: 0.875rem;"><code>${block.content}</code></pre>
                </div>
            `;
        case 'divider':
            return `<hr style="border: none; border-top: 2px solid #f3f4f6; margin: 3rem auto; width: 50%;">`;
        case 'table':
            const rows = parseCSV(block.content);
            return `
                <div class="view-element" style="overflow-x: auto; border: 1px solid #e5e7eb; border-radius: 0.75rem;">
                    <table style="width: 100%; border-collapse: collapse; text-align: left; font-size: 0.875rem;">
                        <tbody>
                            ${rows.map((row, i) => `
                                <tr style="border-bottom: 1px solid #e5e7eb; background: ${i === 0 ? '#f9fafb' : 'transparent'};">
                                    ${row.map(cell => `<td style="padding: 0.75rem 1rem; ${i === 0 ? 'font-weight: 700;' : ''}">${cell}</td>`).join('')}
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `;
        default:
            return '';
    }
}

// --- Event Handlers ---
window.updateBlockContent = (id, value) => {
    updateBlock(id, { content: value });
};

window.updateBlockField = (id, field, value) => {
    updateBlock(id, { [field]: value });
    if (field === 'variant') render(); // Some fields need UI refresh
};

window.updateBlockType = (id, level) => {
    updateBlock(id, { level });
    render();
};

window.revealSpoiler = (el) => {
    const wrapper = el.parentElement;
    wrapper.classList.remove('spoiler-wrapper');
    el.remove();
    wrapper.querySelector('.spoiler-content-blurred').classList.remove('spoiler-content-blurred');
}

function toggleMenu(force) {
    activeMenu = force !== undefined ? force : !activeMenu;
    fabMenu.classList.toggle('open', activeMenu);
    fabTrigger.classList.toggle('active', activeMenu);
}

function togglePreview() {
    isPreview = !isPreview;
    previewBtn.innerHTML = isPreview
        ? '<i data-lucide="edit-3" style="width: 16px; height: 16px;"></i> Editar'
        : '<i data-lucide="eye" style="width: 16px; height: 16px;"></i> Resultado';
    render();
}

function openJsonModal() {
    jsonTextarea.value = JSON.stringify(blocks, null, 2);
    jsonModal.classList.add('open');
}

function closeJsonModal() {
    jsonModal.classList.remove('open');
}

function importJson(mode) {
    try {
        const data = JSON.parse(jsonTextarea.value);
        if (!Array.isArray(data)) throw new Error('El JSON debe ser un array de bloques.');

        const cleanData = data.map(b => ({ ...b, id: generateId() }));
        if (mode === 'replace') {
            if (confirm('¿Estás seguro de que quieres reemplazar todo el contenido?')) {
                blocks = cleanData;
            } else return;
        } else {
            blocks = [...blocks, ...cleanData];
        }
        closeJsonModal();
        render();
    } catch (e) {
        alert('Error parsing JSON: ' + e.message);
    }
}

function copyJson() {
    jsonTextarea.select();
    document.execCommand('copy');
    alert('JSON copiado al portapapeles');
}

function downloadJson() {
    const blob = new Blob([jsonTextarea.value], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `articulo-${Date.now()}.json`;
    a.click();
}

// --- Global API (preserving original functionality) ---
window.ArticleEditorAPI = {
    getJson: () => JSON.stringify(blocks, null, 2),
    addElement: (type, data = {}) => addBlock(type, data),
    clear: () => { blocks = []; render(); },
    setJson: (jsonString) => {
        try {
            const parsed = JSON.parse(jsonString);
            if (Array.isArray(parsed)) {
                blocks = parsed.map(b => ({ ...b, id: b.id || generateId() }));
                render();
            }
        } catch (e) { console.error("JSON inválido", e); }
    },
    setConfig: (config) => {
        editorConfig = { ...editorConfig, ...config };
        render();
        updateUI(); // Llamar a una función para actualizar elementos persistentes del DOM
    },
    getConfig: () => ({ ...editorConfig })
};

function updateUI() {
    // Actualizar visibilidad de elementos que no se controlan solo por el render del canvas
    const fabContainer = document.querySelector('.fab-container');
    const publishBtn = document.querySelector('.btn-primary');
    const configBtn = document.querySelector('header .btn-ghost.btn-icon');

    if (fabContainer) fabContainer.style.display = (editorConfig.allowAdd && !editorConfig.lockLayout) ? 'flex' : 'none';
    if (publishBtn) publishBtn.style.display = editorConfig.showPublish ? 'inline-flex' : 'none';
    if (configBtn) configBtn.style.display = editorConfig.showConfig ? 'inline-flex' : 'none';

    // Filtrar items del FAB menu
    const menuItems = document.querySelectorAll('.menu-item');
    menuItems.forEach(item => {
        const type = item.getAttribute('onclick').match(/'([^']+)'/)[1];
        item.style.display = editorConfig.allowedItems.includes(type) ? 'flex' : 'none';
    });

    // Controlar botones del modal JSON
    const importBtns = document.querySelectorAll('#json-modal .btn-ghost[onclick*="importJson"], #json-modal .btn-primary');
    const exportBtns = document.querySelectorAll('#json-modal .btn-ghost[onclick*="copyJson"], #json-modal .btn-ghost[onclick*="downloadJson"]');

    importBtns.forEach(b => b.style.display = editorConfig.showImport ? 'inline-flex' : 'none');
    exportBtns.forEach(b => b.style.display = editorConfig.showExport ? 'inline-flex' : 'none');
}

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    updateUI();
    render();

    fabTrigger.addEventListener('click', () => toggleMenu());
    previewBtn.addEventListener('click', togglePreview);

    // Close menu when clicking outside
    document.addEventListener('click', (e) => {
        if (!fabTrigger.contains(e.target) && !fabMenu.contains(e.target) && activeMenu) {
            toggleMenu(false);
        }
    });

    // Make global functions available
    window.addBlock = addBlock;
    window.removeBlock = removeBlock;
    window.moveBlock = moveBlock;
    window.toggleHidden = toggleHidden;
    window.togglePreview = togglePreview;
    window.openJsonModal = openJsonModal;
    window.closeJsonModal = closeJsonModal;
    window.importJson = importJson;
    window.copyJson = copyJson;
    window.downloadJson = downloadJson;
});
