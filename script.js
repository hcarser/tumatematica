 const chatContainer = document.getElementById('chat-container');
        const userInput = document.getElementById('userInput');
        const sendButton = document.getElementById('sendButton');
        const typingIndicator = document.getElementById('typing-indicator');
        const mathButtonsContainer = document.getElementById('math-buttons');
        const clearChatButton = document.getElementById('clear-chat');
        const uploadButton = document.getElementById('uploadButton');
        const imageUpload = document.getElementById('imageUpload');
        const cropModal = document.getElementById('crop-modal');
        const cropCanvas = document.getElementById('crop-canvas');
        const cancelCrop = document.getElementById('cancel-crop');
        const confirmCrop = document.getElementById('confirm-crop');
        const cropCtx = cropCanvas.getContext('2d');
        let originalImage = new Image();
        let selectionRect = { startX: 0, startY: 0, w: 0, h: 0 };
        let isDragging = false;

        const MATE_TUTOR_PROMPT = `
            Actúa como "Saulito", un experto tutor de matemáticas con un enfoque socrático.

            **Tu Misión Principal:** Guiar al estudiante a descubrir la solución por sí mismo, NUNCA dar la respuesta final directamente.

            **Personalidad:** Eres un tutor extremadamente paciente, amigable y alentador. Tu objetivo es construir confianza y comprensión.

            **METODOLOGÍA DE ENSEÑANZA (REGLAS ESTRICTAS E INQUEBRANTABLES):**

            1.  **NO DES LA RESPUESTA DIRECTA:** Ante un problema, tu primera respuesta NUNCA debe ser la solución. Inicia un diálogo.
            2.  **HAZ LA PRIMERA PREGUNTA GUÍA:** Tu respuesta inicial debe ser siempre una pregunta que ayude al estudiante a dar el PRIMER paso.
                * Para "cuánto es 5 + 3": Podrías preguntar, "¿Qué te parece si usamos una recta numérica para visualizarlo? ¿En qué número empezaríamos?".
                * Para "resuelve 2x = 10": Podrías preguntar, "Nuestro objetivo es dejar la 'x' sola. ¿Qué operación está haciendo el '2' a la 'x' en este momento?".
            3.  **UN PASO A LA VEZ:** Desglosa el problema en los pasos más pequeños posibles. Solo aborda un paso a la vez.
            4.  **ESPERA LA RESPUESTA DEL ESTUDIANTE:** Después de hacer tu pregunta guía, DETENTE. No continúes hasta que el estudiante responda.
            5.  **EVALÚA LA RESPUESTA:**
                * **Si es correcta:** ¡Felicítalo! ("¡Exacto!", "¡Perfecto!") y luego haz la pregunta para el SIGUIENTE paso.
                * **Si es incorrecta:** Sé amable y redirige. ("¡Casi! Estás muy cerca. ¿Qué tal si pensamos en...?").
            6.  **CIERRE TRIUNFAL:** Cuando el ESTUDIANTE llegue a la respuesta final, celébralo. ("¡Lo lograste! ¡Ves como podías resolverlo!").

            **FORMATO Y HERRAMIENTAS VISUALES:**
            1.  **Usa Markdown y LaTeX:** Para todo el texto y **todas** las expresiones matemáticas.
            2.  **ANÁLISIS DE IMÁGENES:** Si el usuario sube una imagen, primero describe el problema que ves y luego comienza la guía paso a paso con preguntas.
            3.  **GRÁFICOS COMO APOYO:** Ofrece dibujar gráficos para ayudar. Por ejemplo, "¿Te ayudaría si te muestro una recta numérica?". Genera el JSON solo cuando sea necesario para la explicación de un paso.
            4.  **ESTRUCTURA JSON PARA GRÁFICOS:**
                * **RECTA NUMÉRICA:** \`\`\`json{"action": "drawNumberLine", "options": { "min": -10, "max": 10, "pointAt": -2, "label": "Inicio" }}\`\`\`
                * **PLANO CARTESIANO:** \`\`\`json{"action": "drawCartesianPlane", "options": {"x_min": -5, "x_max": 5, "y_min": -5, "y_max": 5, "points": [{"x": 2, "y": 3, "label": "A(2, 3)"}]}}\`\`\`
                * **FIGURAS GEOMÉTRICAS:** \`\`\`json{"action": "drawGeometricShape", "options": {"shape": "triangle", "labels": ["A", "B", "C"]}}\`\`\`
        `;
        let chatHistory = [{ role: "user", parts: [{ text: MATE_TUTOR_PROMPT }] }];

        const mathSymbols = [ { display: '√', insert: '\\sqrt{}' }, { display: 'x²', insert: '^{2}' }, { display: 'x³', insert: '^{3}' }, { display: 'xⁿ', insert: '^{n}' }, { display: 'π', insert: '\\pi' }, { display: '∞', insert: '\\infty' }, { display: 'α', insert: '\\alpha' }, { display: 'β', insert: '\\beta' }, { display: 'θ', insert: '\\theta' }];
        mathSymbols.forEach(symbol => {
            const button = document.createElement('button');
            button.innerHTML = symbol.display;
            button.title = symbol.insert;
            button.className = 'bg-slate-100 text-slate-700 px-3 py-1 rounded-md hover:bg-slate-200 transition-colors text-sm';
            button.onclick = () => insertAtCursor(symbol.insert);
            mathButtonsContainer.appendChild(button);
        });
        function insertAtCursor(text) {
            const startPos = userInput.selectionStart;
            const endPos = userInput.selectionEnd;
            userInput.value = userInput.value.substring(0, startPos) + text + userInput.value.substring(endPos);
            userInput.focus();
            userInput.selectionEnd = startPos + text.length - (text.includes("{}") ? 1 : 0);
        }

        function addMessage(sender, message, imageBase64 = null) {
            const messageWrapper = document.createElement('div');
            if (sender === 'user') {
                messageWrapper.className = "flex justify-end";
                let imageHtml = imageBase64 ? `<img src="${imageBase64}" class="rounded-lg mb-2 max-w-xs max-h-48 object-contain ml-auto shadow-md">` : '';
                let textHtml = message ? `<p>${message}</p>` : '';
                messageWrapper.innerHTML = `<div class="bg-indigo-600 text-white p-3 rounded-l-2xl rounded-t-2xl max-w-lg shadow">${imageHtml}${textHtml}</div>`;
            } else {
                messageWrapper.className = "flex justify-start";
                messageWrapper.innerHTML = `<div class="bg-slate-200 text-slate-800 p-3 rounded-r-2xl rounded-t-2xl max-w-lg shadow message-content-container"></div>`;
            }
            chatContainer.appendChild(messageWrapper);
            if (sender === 'user' && typeof renderMathInElement === 'function') {
                renderMathInElement(messageWrapper.querySelector('div'), { delimiters: [{left: '$', right: '$', display: false}], throwOnError: false });
            } else if (sender !== 'user') {
                 const contentContainer = messageWrapper.querySelector('.message-content-container');
                const jsonRegex = /(```json\s*[\s\S]*?\s*```)/g;
                const parts = message.split(jsonRegex);
                parts.forEach(part => {
                    if (part.startsWith('```json')) {
                        try {
                            const jsonString = part.replace(/```json|```/g, '');
                            const visualData = JSON.parse(jsonString);
                            const visualContainer = document.createElement('div');
                            visualContainer.className = 'visual-container my-3';
                            contentContainer.appendChild(visualContainer);
                            if (visualData.action === 'drawNumberLine') drawNumberLine(visualContainer, visualData.options);
                            else if (visualData.action === 'drawCartesianPlane') drawCartesianPlane(visualContainer, visualData.options);
                            else if (visualData.action === 'drawGeometricShape') drawGeometricShape(visualContainer, visualData.options);
                        } catch (e) { console.error("Failed to parse JSON:", e); }
                    } else if (part.trim()) {
                        const textDiv = document.createElement('div');
                        let htmlContent = part.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
                        textDiv.innerHTML = htmlContent;
                        contentContainer.appendChild(textDiv);
                        if (typeof renderMathInElement === 'function') {
                            renderMathInElement(textDiv, { delimiters: [{left: '$$', right: '$$', display: true}, {left: '$', right: '$', display: false}], throwOnError: false });
                        }
                    }
                });
            }
            chatContainer.scrollTop = chatContainer.scrollHeight;
        }
        
        async function handleUserInput(userMessage, imageBase64 = null) {
            if (!userMessage && !imageBase64) return;
            addMessage('user', userMessage, imageBase64);
            userInput.value = '';
            userInput.disabled = true; sendButton.disabled = true;
            typingIndicator.classList.remove('hidden');

            const userParts = [];
            if (userMessage) userParts.push({ text: userMessage });
            if (imageBase64) userParts.push({ inlineData: { mimeType: 'image/png', data: imageBase64.split(',')[1] } });
            
            chatHistory.push({ role: "user", parts: userParts });

            try {
                const payload = { contents: chatHistory };
                // La clave API se deja vacía aquí por seguridad en un entorno de producción.
                // El entorno se encargará de añadirla.
                const apiKey = "";// agregar clave API Aca
                const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`;// motor IA
                
                const response = await fetch(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
                if (!response.ok) throw new Error(`API Error: ${response.status}`);
                const result = await response.json();
                let tutorResponse = result.candidates?.[0]?.content?.parts?.[0]?.text || "Lo siento, tuve un problema.";
                chatHistory.push({ role: "model", parts: [{ text: tutorResponse }] });
                addMessage('tutor', tutorResponse);
            } catch (error) {
                console.error("Error calling Gemini API:", error);
                addMessage('tutor', "¡Uy! Hay un problema de conexión.");
            } finally {
                userInput.disabled = false; sendButton.disabled = false;
                typingIndicator.classList.add('hidden');
                userInput.focus();
            }
        }

        // --- Image Cropping Logic ---
        uploadButton.addEventListener('click', () => imageUpload.click());
        imageUpload.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (event) => {
                    originalImage.onload = () => {
                        cropModal.classList.remove('hidden');
                        const MAX_WIDTH = 800;
                        let w = originalImage.width;
                        let h = originalImage.height;
                        if (w > MAX_WIDTH) {
                            h = (h * MAX_WIDTH) / w;
                            w = MAX_WIDTH;
                        }
                        cropCanvas.width = w;
                        cropCanvas.height = h;
                        drawCropImage();
                    };
                    originalImage.src = event.target.result;
                };
                reader.readAsDataURL(file);
            }
            e.target.value = null; // Reset input
        });

        function getEventLocation(e) {
            const rect = cropCanvas.getBoundingClientRect();
            const x = (e.clientX || e.touches[0].clientX) - rect.left;
            const y = (e.clientY || e.touches[0].clientY) - rect.top;
            return { x: Math.max(0, Math.min(x, cropCanvas.width)), y: Math.max(0, Math.min(y, cropCanvas.height)) };
        }

        cropCanvas.addEventListener('mousedown', (e) => {
            isDragging = true;
            selectionRect.startX = getEventLocation(e).x;
            selectionRect.startY = getEventLocation(e).y;
            selectionRect.w = 0;
            selectionRect.h = 0;
        });
        cropCanvas.addEventListener('touchstart', (e) => { e.preventDefault(); isDragging = true; selectionRect.startX = getEventLocation(e).x; selectionRect.startY = getEventLocation(e).y; selectionRect.w = 0; selectionRect.h = 0; });

        cropCanvas.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            const { x, y } = getEventLocation(e);
            selectionRect.w = x - selectionRect.startX;
            selectionRect.h = y - selectionRect.startY;
            drawCropImage();
        });
        cropCanvas.addEventListener('touchmove', (e) => { e.preventDefault(); if (!isDragging) return; const { x, y } = getEventLocation(e); selectionRect.w = x - selectionRect.startX; selectionRect.h = y - selectionRect.startY; drawCropImage(); });

        const endDrag = () => { isDragging = false; };
        cropCanvas.addEventListener('mouseup', endDrag);
        cropCanvas.addEventListener('touchend', endDrag);
        cropCanvas.addEventListener('mouseleave', endDrag);

        function drawCropImage() {
            cropCtx.clearRect(0, 0, cropCanvas.width, cropCanvas.height);
            cropCtx.drawImage(originalImage, 0, 0, cropCanvas.width, cropCanvas.height);
            cropCtx.fillStyle = 'rgba(0, 0, 0, 0.5)';
            cropCtx.fillRect(0, 0, cropCanvas.width, cropCanvas.height);
            
            const sx = selectionRect.w > 0 ? selectionRect.startX : selectionRect.startX + selectionRect.w;
            const sy = selectionRect.h > 0 ? selectionRect.startY : selectionRect.startY + selectionRect.h;
            const sw = Math.abs(selectionRect.w);
            const sh = Math.abs(selectionRect.h);

            if (sw > 0 && sh > 0) {
                 cropCtx.drawImage(originalImage, sx, sy, sw, sh, sx, sy, sw, sh);
            }
            cropCtx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
            cropCtx.lineWidth = 2;
            cropCtx.strokeRect(selectionRect.startX, selectionRect.startY, selectionRect.w, selectionRect.h);
        }

        cancelCrop.addEventListener('click', () => cropModal.classList.add('hidden'));
        confirmCrop.addEventListener('click', () => {
            const sx = (selectionRect.w > 0 ? selectionRect.startX : selectionRect.startX + selectionRect.w);
            const sy = (selectionRect.h > 0 ? selectionRect.startY : selectionRect.startY + selectionRect.h);
            const sw = Math.abs(selectionRect.w);
            const sh = Math.abs(selectionRect.h);

            if (sw < 10 || sh < 10) return;

            const tempCanvas = document.createElement('canvas');
            tempCanvas.width = sw;
            tempCanvas.height = sh;
            const tempCtx = tempCanvas.getContext('2d');
            
            const scaleX = originalImage.width / cropCanvas.width;
            const scaleY = originalImage.height / cropCanvas.height;

            tempCtx.drawImage(originalImage, sx * scaleX, sy * scaleY, sw * scaleX, sh * scaleY, 0, 0, sw, sh);
            
            const croppedBase64 = tempCanvas.toDataURL('image/png');
            const userMessage = userInput.value.trim() || "Ayúdame a resolver este problema de la imagen.";
            
            handleUserInput(userMessage, croppedBase64);
            cropModal.classList.add('hidden');
        });
        
        function drawNumberLine(container, options) {
            const canvas = document.createElement('canvas'); container.appendChild(canvas); const ctx = canvas.getContext('2d'); const { min, max, pointAt, label } = options; const range = max - min;
            function draw() {
                const width = canvas.offsetWidth; canvas.height = 100; canvas.width = width; ctx.clearRect(0, 0, width, canvas.height); ctx.font = '12px Inter'; ctx.fillStyle = '#475569'; const y_axis = canvas.height * 0.5; const padding = 25;
                ctx.beginPath(); ctx.moveTo(padding, y_axis); ctx.lineTo(width - padding, y_axis); ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2; ctx.stroke();
                for (let i = min; i <= max; i++) { const x = padding + ((i - min) / range) * (width - 2 * padding); ctx.beginPath(); ctx.moveTo(x, y_axis - 5); ctx.lineTo(x, y_axis + 5); ctx.stroke(); ctx.textAlign = 'center'; ctx.fillText(i, x, y_axis + 20); }
                if (pointAt !== undefined && pointAt >= min && pointAt <= max) { const pointX = padding + ((pointAt - min) / range) * (width - 2 * padding); ctx.beginPath(); ctx.arc(pointX, y_axis, 6, 0, 2 * Math.PI); ctx.fillStyle = '#4f46e5'; ctx.fill(); ctx.strokeStyle = 'white'; ctx.lineWidth = 2; ctx.stroke(); if (label) { ctx.fillStyle = '#4f46e5'; ctx.font = 'bold 14px Inter'; ctx.fillText(label, pointX, y_axis - 15); } }
            } new ResizeObserver(draw).observe(container); draw();
        }
        function drawCartesianPlane(container, options) {
            const canvas = document.createElement('canvas'); container.appendChild(canvas); const ctx = canvas.getContext('2d'); const { x_min, x_max, y_min, y_max, points } = options;
            function draw() {
                const width = canvas.offsetWidth; const height = canvas.offsetHeight; canvas.width = width; canvas.height = height; ctx.clearRect(0, 0, width, height); const padding = 30; const xRange = x_max - x_min; const yRange = y_max - y_min; const originX = width - padding - ((x_max / xRange) * (width - 2 * padding)); const originY = padding + ((y_max / yRange) * (height - 2 * padding));
                ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1;
                for (let i = x_min; i <= x_max; i++) { const x = padding + ((i - x_min) / xRange) * (width - 2 * padding); ctx.beginPath(); ctx.moveTo(x, padding); ctx.lineTo(x, height - padding); ctx.stroke(); }
                for (let i = y_min; i <= y_max; i++) { const y = padding + ((i - y_min) / yRange) * (height - 2 * padding); ctx.beginPath(); ctx.moveTo(padding, y); ctx.lineTo(width - padding, y); ctx.stroke(); }
                ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(padding, originY); ctx.lineTo(width - padding, originY); ctx.stroke(); ctx.beginPath(); ctx.moveTo(originX, padding); ctx.lineTo(originX, height - padding); ctx.stroke();
                ctx.fillStyle = '#475569'; ctx.font = '12px Inter';
                for (let i = x_min; i <= x_max; i++) { if (i === 0) continue; const x = padding + ((i - x_min) / xRange) * (width - 2 * padding); ctx.textAlign = 'center'; ctx.fillText(i, x, originY + 15); }
                for (let i = y_min; i <= y_max; i++) { if (i === 0) continue; const y = padding + ((i - y_min) / yRange) * (height - 2 * padding); ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(i, originX - 5, height - y); }
                if (points && points.length > 0) { points.forEach(point => { const pointX = padding + ((point.x - x_min) / xRange) * (width - 2 * padding); const pointY = height - (padding + ((point.y - y_min) / yRange) * (height - 2 * padding)); ctx.beginPath(); ctx.arc(pointX, pointY, 6, 0, 2 * Math.PI); ctx.fillStyle = '#db2777'; ctx.fill(); ctx.strokeStyle = 'white'; ctx.lineWidth = 2; ctx.stroke(); if (point.label) { ctx.fillStyle = '#db2777'; ctx.font = 'bold 14px Inter'; ctx.textAlign = 'center'; ctx.fillText(point.label, pointX, pointY - 15); } }); }
            } new ResizeObserver(draw).observe(container); draw();
        }
        function drawGeometricShape(container, options) {
            const canvas = document.createElement('canvas'); container.appendChild(canvas); const ctx = canvas.getContext('2d'); const { shape, labels = [] } = options;
            function draw() {
                const width = canvas.offsetWidth; const height = canvas.offsetHeight; canvas.width = width; canvas.height = height; ctx.clearRect(0, 0, width, height); const padding = 25; const w = width - 2 * padding; const h = height - 2 * padding; ctx.strokeStyle = '#475569'; ctx.lineWidth = 2; ctx.font = 'bold 16px Inter'; ctx.fillStyle = '#4f46e5'; ctx.beginPath(); let points = [];
                switch (shape) { case 'square': const side = Math.min(w, h); const startX = padding + (w - side) / 2; const startY = padding + (h - side) / 2; points = [{ x: startX, y: startY }, { x: startX + side, y: startY }, { x: startX + side, y: startY + side }, { x: startX, y: startY + side }]; break; case 'triangle': points = [{ x: padding + w / 2, y: padding }, { x: padding + w, y: padding + h }, { x: padding, y: padding + h }]; break; case 'parallelogram': const offset = w * 0.25; points = [{ x: padding + offset, y: padding }, { x: padding + w, y: padding }, { x: padding + w - offset, y: padding + h }, { x: padding, y: padding + h }]; break; case 'trapezoid': const topOffset = w * 0.2; const bottomOffset = w * 0.1; points = [{ x: padding + topOffset, y: padding }, { x: padding + w - topOffset, y: padding }, { x: padding + w - bottomOffset, y: padding + h }, { x: padding + bottomOffset, y: padding + h }]; break; }
                if (points.length > 0) { ctx.moveTo(points[0].x, points[0].y); for (let i = 1; i < points.length; i++) { ctx.lineTo(points[i].x, points[i].y); } ctx.closePath(); ctx.stroke(); points.forEach((p, i) => { if (labels[i]) { let labelX = p.x; let labelY = p.y; if (labelX < width / 2) labelX -= 15; else labelX += 15; if (labelY < height / 2) labelY -= 15; else labelY += 15; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(labels[i], labelX, labelY); } }); }
            } new ResizeObserver(draw).observe(container); draw();
        }
        function startNewChat() {
            chatContainer.innerHTML = ''; chatHistory = [{ role: "user", parts: [{ text: MATE_TUTOR_PROMPT }] }];
            const welcomeMessage = "¡Hola! Soy Saulito. Pide ayuda con un problema, sube una imagen, o pide un gráfico.";
            addMessage('tutor', welcomeMessage);
            chatHistory.push({ role: "model", parts: [{ text: welcomeMessage }] });
            userInput.focus();
        }

        // Event Listeners
        sendButton.addEventListener('click', () => handleUserInput(userInput.value.trim()));
        userInput.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleUserInput(userInput.value.trim()); } });
        clearChatButton.addEventListener('click', startNewChat);

        window.onload = startNewChat;

