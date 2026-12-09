'use client';

/** A submit button that asks first. For actions that cannot be undone. */
export default function ConfirmSubmit({ message, children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { message: string }) {
  return (
    <button {...props} type="submit" onClick={(event) => { if (!window.confirm(message)) event.preventDefault(); }}>
      {children}
    </button>
  );
}
