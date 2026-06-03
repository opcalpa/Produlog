export default function ToggleSwitch({ checked, onChange, disabled = false, size = 'sm' }) {
  const sizes = {
    sm: { track: 'w-8 h-[18px]', thumb: 'w-3.5 h-3.5', translate: 'translate-x-[14px]' },
    md: { track: 'w-10 h-[22px]', thumb: 'w-4 h-4', translate: 'translate-x-[18px]' },
  };
  const s = sizes[size] || sizes.sm;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex shrink-0 ${s.track} rounded-full transition-colors duration-200 ease-in-out focus:outline-none ${
        disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
      } ${checked ? 'bg-indigo-500' : 'bg-gray-300 ring-1 ring-inset ring-gray-400/40'}`}
    >
      <span
        className={`pointer-events-none inline-block ${s.thumb} rounded-full bg-white shadow ring-1 ring-black/5 transform transition-transform duration-200 ease-in-out ${
          checked ? s.translate : 'translate-x-0.5'
        } mt-[2px]`}
      />
    </button>
  );
}
