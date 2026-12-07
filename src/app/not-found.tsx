import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { Button } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-6 text-center">
      <BrandLogo size="lg" className="mb-6" />
      <span className="inline-flex rounded-full border border-brand/25 bg-brand/10 px-3 py-0.5 text-xs font-semibold text-primary">
        Erro 404
      </span>
      <h1 className="mt-3 font-display text-3xl font-bold tracking-tight">
        Rota não encontrada
      </h1>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        O endereço acessado não existe ou foi movido dentro do painel administrativo RotaRDV.
      </p>
      <Button asChild className="mt-6">
        <Link href="/dashboard">
          <ArrowLeft className="h-4 w-4" /> Voltar ao Dashboard
        </Link>
      </Button>
    </div>
  );
}
