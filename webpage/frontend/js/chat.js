"use strict";

const chatToggle = document.getElementById("chatToggle");
const chatPanel = document.getElementById("chatPanel");
const chatClose = document.getElementById("chatClose");
const chatMessages = document.getElementById("chatMessages");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");

const chatHistory = [];
let chatSending = false;
let chatGreeted = false;

const scrollChatToBottom = () => {
    chatMessages.scrollTop = chatMessages.scrollHeight;
};

const appendChatMessage = (role, text) => {
    const element = document.createElement("div");
    element.className = "site-chat-message site-chat-message-" + role;
    element.textContent = text;
    chatMessages.appendChild(element);
    scrollChatToBottom();
    return element;
};

const setChatOpen = (open) => {
    chatPanel.classList.toggle("open", open);
    chatToggle.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) {
        if (!chatGreeted) {
            chatGreeted = true;
            appendChatMessage("model", "Cześć! Zapytaj mnie o projekty i usługi Patryk360.");
        }
        chatInput.focus();
    }
};

chatToggle.addEventListener("click", () => {
    setChatOpen(!chatPanel.classList.contains("open"));
});

chatClose.addEventListener("click", () => {
    setChatOpen(false);
});

chatForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const message = chatInput.value.trim();
    if (!message || chatSending) return;
    chatSending = true;
    chatInput.value = "";
    chatInput.disabled = true;
    appendChatMessage("user", message);
    const pending = appendChatMessage("model", "Piszę...");
    pending.classList.add("site-chat-message-pending");
    try {
        const response = await fetch("/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message, history: chatHistory.slice(-12) })
        });
        const data = await response.json().catch(() => null);
        pending.remove();
        if (!response.ok || !data || typeof data.reply !== "string") {
            appendChatMessage("error", data && typeof data.error === "string" ? data.error : "Czat jest chwilowo niedostępny. Spróbuj ponownie później.");
        } else {
            appendChatMessage("model", data.reply);
            chatHistory.push({ role: "user", text: message });
            chatHistory.push({ role: "model", text: data.reply });
        }
    } catch (error) {
        pending.remove();
        appendChatMessage("error", "Czat jest chwilowo niedostępny. Spróbuj ponownie później.");
    } finally {
        chatSending = false;
        chatInput.disabled = false;
        chatInput.focus();
    }
});
