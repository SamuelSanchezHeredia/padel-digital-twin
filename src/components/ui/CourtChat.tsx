import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Bot, CircleAlert, LoaderCircle, MessageCircle, Send, X } from 'lucide-react';
import type { CourtChatContext } from '../../types/chat';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface CourtChatProps {
  isOpen: boolean;
  onClose: () => void;
  context: CourtChatContext;
}

const welcomeMessage: ChatMessage = {
  role: 'assistant',
  content:
    '¡Hola! Soy el asistente de esta pista. Puedo ayudarte con la escena 3D y consultar la ocupación, los focos, la climatización y la telemetría actual.',
};

function isChatResponse(value: unknown): value is { reply: string; error?: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'reply' in value &&
    typeof value.reply === 'string'
  );
}

export function CourtChat({ isOpen, onClose, context }: CourtChatProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([welcomeMessage]);
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (isOpen && dialog && !dialog.open) {
      dialog.showModal();
      inputRef.current?.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isSending]);

  const requestReply = async (conversation: ChatMessage[]) => {
    setIsSending(true);
    setError(null);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: conversation.slice(1), context }),
      });
      const payload: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const message =
          typeof payload === 'object' &&
          payload !== null &&
          'error' in payload &&
          typeof payload.error === 'string'
            ? payload.error
            : 'No se pudo obtener una respuesta del asistente.';
        throw new Error(message);
      }

      if (!isChatResponse(payload)) {
        throw new Error('El servidor devolvió una respuesta no válida.');
      }

      setMessages((current) => [...current, { role: 'assistant', content: payload.reply }]);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo conectar con el asistente.',
      );
    } finally {
      setIsSending(false);
    }
  };

  const sendMessage = (content: string) => {
    const trimmed = content.trim();
    if (!trimmed || isSending) return;

    const nextMessages = [...messages, { role: 'user' as const, content: trimmed }];
    setMessages(nextMessages);
    setDraft('');
    void requestReply(nextMessages);
  };

  const submitMessage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    sendMessage(draft);
  };

  const closeDialog = () => {
    dialogRef.current?.close();
    onClose();
  };

  return (
    <dialog
      className="court-chat"
      ref={dialogRef}
      aria-labelledby="court-chat-title"
      onClose={onClose}
    >
      <div className="court-chat__layout">
        <header className="court-chat__header">
          <div className="court-chat__identity">
            <span className="court-chat__avatar"><Bot size={19} /></span>
            <div>
              <h2 id="court-chat-title">Asistente de pista</h2>
              <p><span /> Especialista en este gemelo digital</p>
            </div>
          </div>
          <button
            className="court-chat__close"
            type="button"
            onClick={closeDialog}
            aria-label="Cerrar chat"
          >
            <X size={17} />
          </button>
        </header>

        <div className="court-chat__scope">
          <MessageCircle size={13} />
          <span>Solo hablamos de la pista; consulto el estado actual de la simulación.</span>
        </div>

        <div className="court-chat__messages" aria-live="polite" aria-relevant="additions text">
          {messages.map((message, index) => (
            <div
              className={`court-chat__message court-chat__message--${message.role}`}
              key={`${message.role}-${index}`}
            >
              {message.role === 'assistant' && (
                <span className="court-chat__message-icon"><Bot size={14} /></span>
              )}
              <p>{message.content}</p>
            </div>
          ))}
          {isSending && (
            <div className="court-chat__message court-chat__message--assistant">
              <span className="court-chat__message-icon"><Bot size={14} /></span>
              <p className="court-chat__typing"><LoaderCircle size={14} /> Consultando la pista…</p>
            </div>
          )}
          {error && (
            <p className="court-chat__error" role="alert">
              <CircleAlert size={14} /> {error}
            </p>
          )}
          <div ref={messagesEndRef} />
        </div>

        {messages.length === 1 && (
          <div className="court-chat__suggestions" aria-label="Preguntas sugeridas">
            <button type="button" onClick={() => sendMessage('¿Cómo funciona el ahorro automático de iluminación?')}>
              ¿Cómo funciona el ahorro de luz?
            </button>
            <button type="button" onClick={() => sendMessage('¿Qué datos son simulados y cuáles vienen del tiempo real?')}>
              ¿Qué datos son simulados?
            </button>
            <button type="button" onClick={() => sendMessage('¿Cuál es el estado actual de la pista y cuánta potencia consume?')}>
              ¿Cuál es el estado actual?
            </button>
          </div>
        )}

        <form className="court-chat__form" onSubmit={submitMessage}>
          <label className="sr-only" htmlFor="court-chat-input">Escribe una pregunta sobre la pista</label>
          <input
            id="court-chat-input"
            ref={inputRef}
            type="text"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Pregunta sobre la pista…"
            maxLength={1200}
            disabled={isSending}
          />
          <button
            type="submit"
            aria-label="Enviar mensaje"
            disabled={isSending || !draft.trim()}
          >
            <Send size={16} />
          </button>
        </form>
        <p className="court-chat__disclaimer">
          La IA puede equivocarse. Las mediciones interiores de esta aplicación son simuladas.
        </p>
      </div>
    </dialog>
  );
}
