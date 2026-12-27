interface GoogleSignInButtonProps {
  onClick: () => void;
  loading?: boolean;
  label?: string;
  fullWidth?: boolean;
  size?: 'sm' | 'md';
}

export function GoogleSignInButton({
  onClick,
  loading = false,
  label = 'Sign in with Google',
  fullWidth = false,
  size = 'md',
}: GoogleSignInButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className={`${fullWidth ? 'w-full' : ''} ${
        size === 'sm' ? 'min-h-[40px] px-3.5 text-xs' : 'min-h-[44px] px-4 text-sm'
      } rounded-xl border border-hairline bg-surface text-ink font-semibold hover:bg-surface-subtle transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 disabled:cursor-wait active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand`}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          fill="#4285F4"
          d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.83Z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
        />
        <path
          fill="#FBBC05"
          d="M5.28 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.28a12 12 0 0 0 0 10.8l4-3.1Z"
        />
        <path
          fill="#EA4335"
          d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.6l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
        />
      </svg>
      <span>{loading ? 'Signing in…' : label}</span>
    </button>
  );
}
