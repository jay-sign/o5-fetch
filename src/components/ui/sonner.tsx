import { Toaster as Sonner, toast } from "sonner";
import { Check, X, AlertTriangle, Info, Loader2 } from "lucide-react";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="dark"
      position="bottom-center"
      offset={20}
      gap={6}
      visibleToasts={2}
      duration={2500}
      closeButton
      className="toaster group"
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "group relative flex items-center gap-2.5 w-auto min-w-[200px] max-w-sm px-3.5 py-2.5 rounded-lg bg-[#141414] border border-white/[0.06] shadow-lg",
          title: "text-[13px] font-medium text-foreground/85 leading-snug tracking-[-0.01em]",
          description: "text-[11px] text-foreground/50 leading-snug mt-0.5",
          actionButton:
            "text-[11px] font-medium text-foreground/60 hover:text-foreground/80 transition-colors ml-auto",
          cancelButton:
            "text-[11px] font-medium text-foreground/40 hover:text-foreground/60 transition-colors",
          closeButton:
            "!absolute !right-2 !top-2 !left-auto !transform-none !bg-transparent !border-0 !text-foreground/25 hover:!text-foreground/50 !p-0.5 !w-4 !h-4 !rounded transition-colors",
          success: "[&>svg]:text-emerald-400/80",
          error: "[&>svg]:text-red-400/80",
          warning: "[&>svg]:text-amber-400/80",
          info: "[&>svg]:text-foreground/50",
          loading: "[&>svg]:text-foreground/40",
        },
      }}
      icons={{
        success: <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} />,
        error: <X className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} />,
        warning: <AlertTriangle className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />,
        info: <Info className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />,
        loading: <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" strokeWidth={2} />,
      }}
      {...props}
    />
  );
};

export { Toaster, toast };
