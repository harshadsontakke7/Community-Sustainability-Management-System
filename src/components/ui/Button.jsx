import { Loader2 } from 'lucide-react';

const variants = {
  primary: 'bg-forest-600 text-white hover:bg-forest-700 shadow-sm',
  secondary: 'bg-mint text-forest-700 hover:bg-forest-200',
  outline: 'border border-line bg-white text-ink hover:bg-forest-50',
  ghost: 'text-ink-soft hover:bg-forest-50 hover:text-forest-700',
  danger: 'bg-red-600 text-white hover:bg-red-700',
};

const sizes = {
  sm: 'h-9 px-3.5 text-sm',
  md: 'h-11 px-5 text-sm',
  lg: 'h-12 px-6 text-base',
};

export default function Button({
  as: Tag = 'button',
  variant = 'primary',
  size = 'md',
  loading = false,
  icon: Icon,
  className = '',
  children,
  disabled,
  ...props
}) {
  const isButton = Tag === 'button';
  return (
    <Tag
      {...(isButton ? { type: props.type || 'button', disabled: disabled || loading } : {})}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon ? <Icon className="h-4 w-4" /> : null}
      {children}
    </Tag>
  );
}
