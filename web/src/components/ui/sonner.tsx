import { Toaster as Sonner, type ToasterProps } from 'sonner';

const Toaster = (props: ToasterProps) => (
  <Sonner
    position="bottom-center"
    // Above the bar of a phone.
    mobileOffset={{ bottom: 'calc(5.75rem + env(safe-area-inset-bottom))' }}
    toastOptions={{
      unstyled: true,
      classNames: {
        toast:
          'flex w-[calc(100vw-2rem)] items-center gap-3 rounded-lg bg-primary px-4 py-3 text-[15px] text-primary-foreground shadow-pop md:w-auto md:max-w-md md:px-3.5 md:py-2.5 md:text-ui',
        description: 'opacity-75',
        actionButton: 'ml-auto font-medium underline underline-offset-4'
      }
    }}
    icons={{ success: null, error: null }}
    {...props}
  />
);

export { Toaster };
