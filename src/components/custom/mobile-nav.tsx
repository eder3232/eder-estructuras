"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { siteConfig, systemLinks, theoryLinks } from "@/lib/site-config";

/**
 * La navegación en el celular: un menú lateral. En una barra de 390 px los
 * seis enlaces ocupaban 270 px de alto antes de llegar al sistema.
 *
 * Avance de S2, no su cierre: la estructura de la navegación sigue siendo la
 * provisional (los sistemas y la teoría, separados).
 */
export function MobileNav() {
  const [open, setOpen] = useState(false);
  const item = "block rounded-md px-3 py-2.5 text-base text-muted-foreground hover:bg-muted hover:text-foreground";

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="md:hidden" title="Menú">
          <Menu />
          <span className="sr-only">Menú</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72">
        <SheetHeader className="p-6 pb-2">
          <SheetTitle>
            <Link href="/" onClick={() => setOpen(false)}>
              {siteConfig.name}
            </Link>
          </SheetTitle>
        </SheetHeader>
        <nav className="flex flex-col gap-1 px-3">
          <p className="px-3 pt-2 pb-1 text-xs tracking-widest text-muted-foreground uppercase">Sistemas</p>
          {systemLinks.map((link) => (
            <Link key={link.href} href={link.href} className={item} onClick={() => setOpen(false)}>
              {link.label}
            </Link>
          ))}
          <p className="px-3 pt-4 pb-1 text-xs tracking-widest text-muted-foreground uppercase">Teoría</p>
          {theoryLinks.map((link) => (
            <Link key={link.href} href={link.href} className={item} onClick={() => setOpen(false)}>
              {link.label}
            </Link>
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
