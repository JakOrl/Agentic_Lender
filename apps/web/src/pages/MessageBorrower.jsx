//==================================================================
// MessageBorrower (page)
// A chat page for a broker to message the borrower on one application.
// Loads the application and its message history from Core, refreshes the
// messages every few seconds, and lets the broker send new messages.
//==================================================================

import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { apiGet, apiPost } from "../services/api";
import { handleLoadError } from "../utils/handleLoadError";

const MAX_LENGTH = 1000;
const POLL_MS = 10000;

//==================================================================
// Renders the application details, the message thread and the send form.
// Holds the application, the messages, the typed text and any errors.
//==================================================================

export default function MessageBorrower() {
    const { applicationId } = useParams();
    const navigate = useNavigate();
    const [application, setApplication] = useState(null);
    const [messages, setMessages] = useState([]);
    const [text, setText] = useState("");
    const [sending, setSending] = useState(false);
    const [sendError, setSendError] = useState("");
    const [error, setError] = useState("");
    const bottomRef = useRef(null);

    useEffect(() => {
        let cancelled = false;

        //==================================================================
        // Fetches the message list for this application and stores it, unless
        // the page has already been left.
        //==================================================================

        async function loadMessages() {
            const data = await apiGet(`/applications/${applicationId}/messages`);
            if (!cancelled) setMessages(data.messages ?? []);
        }

        //==================================================================
        // First load: fetches the application, then its messages. Load errors are
        // passed to the shared error handler.
        //==================================================================

        async function load() {
            try {
                const app = await apiGet(`/applications/${applicationId}`);
                if (cancelled) return;
                setApplication(app);
                await loadMessages();
            } catch (err) {
                if (!cancelled) handleLoadError(err, navigate, setError);
            }
        }
        load();

        const timer = setInterval(() => {
            loadMessages().catch((err) => console.error("Message refresh failed", err));
        }, POLL_MS);

        return () => {
            cancelled = true;
            clearInterval(timer);
        };
    }, [applicationId, navigate]);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages.length]);

    //==================================================================
    // Posts the typed message to Core and adds it to the thread. Redirects to
    // login if the session has expired, otherwise shows the send error.
    //==================================================================

    async function handleSend(e) {
        e.preventDefault();
        const trimmed = text.trim();
        if (!trimmed || sending) return;

        setSendError("");
        setSending(true);
        try {
            const saved = await apiPost(`/applications/${applicationId}/messages`, { text: trimmed });
            setMessages((m) => [...m, saved]);
            setText("");
        } catch (err) {
            if (err.status === 401 || err.message === "Not signed in") {
                navigate("/login");
            } else {
                setSendError(err.message);
            }
        } finally {
            setSending(false);
        }
    }

    if (error) return <div className="data-page"><p role="alert">{error}</p></div>;
    if (!application) return <div className="data-page"><p>Loading...</p></div>;

    return (
        <div className="data-page">
            <h1 className="data-h1">Message The Borrower</h1>
            <hr className="data-hr"/>
            <p className="description">Application: {application.applicationRef ?? application.applicationId}</p>
            <p className="description">Borrower: {application.borrowerId}</p>
            <p className="description pb-4">Status: {application.status}</p>

            <div className="grid gap-4 items-start mb-10 white-card-shadow light:black-card-shadow p-3">
                <div className="flex flex-col gap-2 w-full max-h-96 overflow-y-auto">
                    {messages.length === 0 && (
                        <p className="description">No messages yet.</p>
                    )}

                    {messages.map((m) => {
                        const mine = m.senderRole === "broker";
                        return (
                            <div
                                key={m.messageId}
                                className={`flex flex-col max-w-[70%] ${mine ? "self-end items-end" : "self-start items-start"}`}
                            >
                                <p className="description text-white light:text-black">{m.text}</p>
                                <p className="application-signal">
                                    {mine ? "You" : `${application.borrowerId}`} · {new Date(m.createdAt).toLocaleString([], {
                                        dateStyle: "short",
                                        timeStyle: "short",
                                    })}
                                </p>
                            </div>
                        );
                    })}
                    <div ref={bottomRef} />
                </div>

                <form onSubmit={handleSend} className="flex gap-2 w-full">
                    <input
                        type="text"
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        maxLength={MAX_LENGTH}
                        placeholder="Write a message..."
                        aria-label="Message"
                        className="flex-1 pl-3"
                    />
                    <button
                        type="submit"
                        className="progressButton"
                        disabled={sending || !text.trim()}
                    >
                        {sending ? "Sending..." : "Send"}
                    </button>
                </form>

                {sendError && <p role="alert">{sendError}</p>}
            </div>
        </div>
    );
}
