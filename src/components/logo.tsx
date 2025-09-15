import { cn } from "@/lib/utils";

const Logo = ({ className }: { className?: string }) => {
  return (
    <div className={cn("inline-flex items-center justify-center bg-primary text-primary-foreground h-14 w-14 rounded-full", className)}>
      <span className="text-2xl font-bold">SAZ</span>
    </div>
  );
};

export default Logo;
