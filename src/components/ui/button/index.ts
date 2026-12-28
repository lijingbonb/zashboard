import { cva, type VariantProps } from 'class-variance-authority'

export { default as Button } from './Button.vue'

export const buttonVariants = cva(
  'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 font-medium whitespace-nowrap outline-none select-none transition-[color,background-color,border-color,box-shadow,transform] duration-200 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-current active:scale-[0.98] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 motion-reduce:transition-none motion-reduce:active:scale-100',
  {
    variants: {
      variant: {
        glass:
          'border border-base-content/10 bg-base-100/55 text-base-content shadow-sm backdrop-blur-xl hover:bg-base-100/70 active:bg-base-100/80',
        primary:
          'border border-transparent bg-primary text-primary-content shadow-sm hover:bg-primary/90 active:bg-primary/85',
        ghost:
          'border border-transparent bg-transparent text-base-content hover:bg-base-content/6 active:bg-base-content/10',
        nav: 'border border-transparent bg-transparent text-base-content/60 hover:bg-base-content/6 hover:text-base-content active:bg-base-content/10 aria-[current=page]:bg-base-content/10 aria-[current=page]:text-base-content',
        quick:
          'border border-base-content/8 bg-base-content/5 text-base-content hover:bg-base-content/8 active:bg-base-content/10',
      },
      size: {
        sm: 'h-8 rounded-full px-3 text-xs',
        md: 'h-10 rounded-full px-4 text-sm',
        lg: 'h-12 rounded-full px-5 text-base',
        icon: 'size-10 rounded-full p-0',
        nav: 'h-12 min-w-16 flex-col gap-0.5 rounded-2xl px-2 py-1 text-[11px] leading-none',
      },
    },
    defaultVariants: {
      variant: 'glass',
      size: 'md',
    },
  },
)

export type ButtonVariants = VariantProps<typeof buttonVariants>
