"use client";

import Logo from "@/components/logo";

const Header = () => {
  return (
    <header className="sticky top-0 z-50 w-full border-b bg-card shadow-sm">
      <div className="container flex h-16 items-center px-4 md:px-8">
        <div className="flex items-center gap-4">
          <Logo className="h-10 w-10" />
          <div>
            <h1 className="text-xl font-bold tracking-tight font-headline text-primary">
              SAZ-STUDENTS ATTENDANCE ZONE
            </h1>
            <h3 className="text-sm text-foreground">
              PUNJAB COLLEGE DAEWOO ROAD CAMPUS
            </h3>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
