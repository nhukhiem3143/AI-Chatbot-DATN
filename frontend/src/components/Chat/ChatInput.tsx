import { useRef, useState, type KeyboardEvent } from "react";
import { ArrowUp, FileText, Paperclip, X } from "lucide-react";
import FileUploader from "../../pages/admin/FileUploader";

interface Props {
  onSend: (text: string, files: File[]) => void;
  disabled?: boolean;
  placeholder?: string;
  compact?: boolean;
  allowAttach?: boolean;
}

export default function ChatInput({
  onSend,
  disabled,
  placeholder = "Nhập câu hỏi...",
  compact,
  allowAttach = true,
}: Props) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  const canSend = !disabled && (text.trim().length > 0 || files.length > 0);

  const submit = () => {
    if (!canSend) return;
    onSend(text, files);
    setText("");
    setFiles([]);
    if (areaRef.current) areaRef.current.style.height = "auto";
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const grow = (el: HTMLTextAreaElement) => {
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  };

  return (
    <div className={`chat-input ${compact ? "compact" : ""}`}>
      {files.length > 0 && (
        <div className="chat-files">
          {files.map((f, i) => (
            <span key={f.name + i} className="chat-file-chip">
              <FileText size={13} /> {f.name}
              <button
                onClick={() => setFiles((fs) => fs.filter((_, j) => j !== i))}
                aria-label="Bỏ tệp"
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="chat-input-row">
        {allowAttach && (
          <FileUploader onFiles={(f) => setFiles((old) => [...old, ...f])}>
            <span className="chat-icon-btn">
              <Paperclip size={18} />
            </span>
          </FileUploader>
        )}
        <textarea
          ref={areaRef}
          rows={1}
          value={text}
          placeholder={placeholder}
          onChange={(e) => {
            setText(e.target.value);
            grow(e.target);
          }}
          onKeyDown={onKey}
        />
        <button
          className="chat-send"
          disabled={!canSend}
          onClick={submit}
          aria-label="Gửi"
        >
          <ArrowUp size={18} />
        </button>
      </div>
    </div>
  );
}
