import Image from "next/image";
import { Card, CardContent } from "@/components/ui/card";

/** Centered card with the HomeStock mark, for screens outside the app shell. */
export function AuthScreen({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="grid w-full max-w-[25rem] gap-6">
        <div className="grid justify-items-center gap-4 text-center">
          <Image alt="HomeStock" className="size-14" height={56} priority src="/homestock-icon.svg" unoptimized width={56} />
          <h1 className="text-2xl leading-tight font-bold">{title}</h1>
        </div>
        <Card className="py-6">
          <CardContent className="px-6">{children}</CardContent>
        </Card>
      </div>
    </main>
  );
}
