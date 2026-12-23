// Where a new picture comes from: a small card in the page, right where the picture will go.
import * as React from "react";

import { cn } from "@/lib/utils";

import { embedImages } from "./embed-image";
import { ImageIcon, LinkIcon } from "./icons";

export type Picture = { src: string; alt: string };

/** Whether a picture loads from an address, so nobody adds one that shows up broken. */
function loads(src: string) {
  return new Promise<boolean>((resolve) => {
    const image = new Image();
    image.addEventListener("load", () => resolve(true));
    image.addEventListener("error", () => resolve(false));
    image.src = src;
  });
}

export function ImagePicker({
  onPick,
  onClose,
}: {
  onPick: (picture: Picture) => void;
  /** Nothing was picked. `back` is true when the text should have the cursor again. */
  onClose: (back: boolean) => void;
}) {
  const card = React.useRef<HTMLDivElement>(null);
  const [link, setLink] = React.useState("");
  const [state, setState] = React.useState<"ready" | "reading" | "missing">("ready");
  const [over, setOver] = React.useState(false);
  const busy = state === "reading";

  const close = React.useRef(onClose);
  close.current = onClose;
  React.useEffect(() => {
    const away = (event: PointerEvent) => {
      if (event.target instanceof Node && !card.current?.contains(event.target))
        close.current(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, []);

  const read = async (files: FileList | null) => {
    if (!files?.length || busy) return;
    setState("reading");
    const [picture] = await embedImages([...files]);
    setState("ready");
    if (picture) onPick(picture);
  };
  const follow = async () => {
    const typed = link.trim();
    if (!typed || busy) return;
    const src = /^https?:\/\//i.test(typed) ? typed : `https://${typed}`;
    setState("reading");
    if (await loads(src)) onPick({ src, alt: "" });
    else setState("missing");
  };

  return (
    <div
      ref={card}
      role="group"
      aria-label="Add an image"
      className="w-80 max-w-full rounded-xl bg-popover p-1.5 text-sm text-popover-foreground shadow-lg ring-1 ring-foreground/10"
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        onClose(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        void read(e.dataTransfer.files);
      }}
      onPaste={(e) => {
        if (!e.clipboardData.files.length) return;
        e.preventDefault();
        void read(e.clipboardData.files);
      }}
    >
      <label
        className={cn(
          "flex h-24 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg bg-muted/70 transition-colors hover:bg-accent has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
          over && "bg-accent ring-2 ring-foreground/30",
          busy && "pointer-events-none",
        )}
      >
        <ImageIcon className="size-5 text-muted-foreground" />
        <span className="font-medium">{busy ? "Getting the picture" : "Choose a picture"}</span>
        <span className="text-[13px] text-muted-foreground">or drop or paste one here</span>
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => {
            void read(e.target.files);
            // Choosing the same file again should still count as choosing it.
            e.target.value = "";
          }}
        />
      </label>
      <div className="mt-1.5 flex h-8 items-center gap-2 px-2">
        <LinkIcon className="size-4 shrink-0 text-muted-foreground" />
        <input
          autoFocus
          type="url"
          value={link}
          onChange={(e) => {
            setLink(e.target.value);
            setState("ready");
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            void follow();
          }}
          placeholder="Paste a link to one"
          aria-label="Link to a picture"
          aria-invalid={state === "missing" || undefined}
          className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
        />
      </div>
      {state === "missing" && (
        <p role="alert" className="px-2 pt-0.5 pb-1.5 text-[13px] text-pretty text-bad">
          No picture loads from that address. Check the link, or choose a file.
        </p>
      )}
    </div>
  );
}
