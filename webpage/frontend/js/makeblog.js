const BlogId = 'blog-' + Date.now();
const DraftKey = 'makeblogDraft';
let blogEditor;
let draftTimer = null;

function UploadAdapterPlugin(editor) {
    editor.plugins.get('FileRepository').createUploadAdapter = (loader) => {
        return {
            upload: async () => {
                try {
                    const file = await loader.file;
                    const data = new FormData();
                    data.append('upload', file);

                    const response = await fetch(`/makeblog/upload/${BlogId}`, {
                        method: 'POST',
                        body: data
                    });

                    if (!response.ok) throw new Error('Upload failed');

                    const result = await response.json();
                    
                    return {
                        default: result.url
                    };
                } catch (error) {
                    console.error('Błąd uploadu:', error);
                    throw error;
                }
            }
        };
    };
}

function countWords(html) {
    const text = html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').trim();
    if (!text) return 0;
    return text.split(/\s+/).length;
}

function updateStats() {
    const element = document.getElementById('wordCount');
    if (!element || !blogEditor) return;
    const words = countWords(blogEditor.getData());
    const minutes = Math.max(1, Math.ceil(words / 200));
    element.textContent = words === 0 ? '0 słów · ok. 0 min czytania' : `${words} słów · ok. ${minutes} min czytania`;
}

function saveDraft() {
    if (!blogEditor) return;
    const draft = {
        title: document.getElementById('blogTitle').value,
        description: document.getElementById('blogDescription').value,
        content: blogEditor.getData()
    };
    if (!draft.title && !draft.description && !draft.content) {
        localStorage.removeItem(DraftKey);
        return;
    }
    localStorage.setItem(DraftKey, JSON.stringify(draft));
    const note = document.getElementById('draftNote');
    if (note) note.textContent = 'Szkic zapisany w przeglądarce';
}

function scheduleDraftSave() {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(saveDraft, 600);
}

function restoreDraft() {
    let draft = null;
    try {
        draft = JSON.parse(localStorage.getItem(DraftKey) || 'null');
    } catch (error) {
        draft = null;
    }
    if (!draft) return;
    if (draft.title) document.getElementById('blogTitle').value = draft.title;
    if (draft.description) document.getElementById('blogDescription').value = draft.description;
    if (draft.content) blogEditor.setData(draft.content);
    const note = document.getElementById('draftNote');
    if (note && (draft.title || draft.description || draft.content)) note.textContent = 'Przywrócono szkic z przeglądarki';
}

async function initEditor() {
    try {
        const editor = await ClassicEditor.create(document.querySelector('#editor'), {
            extraPlugins: [ UploadAdapterPlugin ],
            toolbar: {
                items: [
                    'heading', '|',
                    'bold', 'italic', 'link', '|',
                    'bulletedList', 'numberedList', '|',
                    'outdent', 'indent', '|',
                    'imageUpload', 'blockQuote', 'insertTable', 'mediaEmbed', '|',
                    'undo', 'redo'
                ],
                shouldNotGroupWhenFull: true
            },
            heading: {
                options: [
                    { model: 'paragraph', title: 'Akapit', class: 'ck-heading_paragraph' },
                    { model: 'heading2', view: 'h2', title: 'Nagłówek 2', class: 'ck-heading_heading2' },
                    { model: 'heading3', view: 'h3', title: 'Nagłówek 3', class: 'ck-heading_heading3' },
                    { model: 'heading4', view: 'h4', title: 'Nagłówek 4', class: 'ck-heading_heading4' }
                ]
            }
        });
        blogEditor = editor;
        editor.model.document.on('change:data', () => {
            updateStats();
            scheduleDraftSave();
        });
        document.getElementById('blogTitle').addEventListener('input', scheduleDraftSave);
        document.getElementById('blogDescription').addEventListener('input', scheduleDraftSave);
        restoreDraft();
        updateStats();
        console.log("Edytor gotowy");
    } catch (error) {
        console.error("Błąd tworzenia edytora:", error);
    }
}

initEditor();

async function saveBlog() {
    const title = document.getElementById('blogTitle').value;
    const description = document.getElementById('blogDescription').value;
    const content = blogEditor.getData();
    const fileInput = document.getElementById('blogThumbnail');

    if (!title || !content) {
        alert("Wypełnij tytuł i treść!");
        return;
    }

    const formData = new FormData();
    formData.append('title', title);
    formData.append('description', description);
    formData.append('content', content);
    formData.append('blogId', BlogId);
    if (fileInput.files.length > 0) {
        formData.append('thumbnail', fileInput.files[0]);
    }

    try {
        const response = await fetch('/blog/save', {
            method: 'POST',
            body: formData
        });

        if (response.ok) {
            const result = await response.json();
            localStorage.removeItem(DraftKey);
            alert("Blog zapisany pomyślnie!");
            window.location.href = "/blogs";
        } else {
            const errData = await response.json();
            alert("Błąd: " + (errData.error || "Błąd serwera"));
        }
    } catch (err) {
        console.error("Błąd wysyłki:", err);
    }
}

function previewThumbnail(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
        reader.onload = function() {
            const output = document.getElementById('thumbnailPreview');
            output.src = reader.result;
            document.getElementById('thumbnailContainer').style.display = 'block';
    };
    reader.readAsDataURL(file);
}
