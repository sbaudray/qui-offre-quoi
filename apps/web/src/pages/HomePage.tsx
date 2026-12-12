import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/AuthContext';
import { fetchHealth } from '@/lib/api';
import { cn } from '@/lib/utils';

function HealthIndicator() {
  const { isError, isPending } = useQuery({
    queryKey: ['health'],
    queryFn: fetchHealth,
  });

  const label = isPending
    ? 'Vérification du service…'
    : isError
      ? 'Service indisponible'
      : 'Service disponible';

  return (
    <p
      role="status"
      aria-live="polite"
      className={cn(
        'flex items-center gap-2 text-sm',
        isError ? 'text-destructive' : 'text-muted-foreground',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'size-2 rounded-full',
          isPending ? 'bg-muted-foreground' : isError ? 'bg-destructive' : 'bg-emerald-500',
        )}
      />
      {label}
    </p>
  );
}

export function HomePage() {
  const { user, isLoading, signOut } = useAuth();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-6 py-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Qui Offre Quoi ?</h1>
            <p className="text-sm text-muted-foreground">
              Les listes de cadeaux de votre famille, sans spoiler.
            </p>
          </div>
          {!isLoading && user ? (
            <div className="flex items-center gap-3">
              <span className="text-sm text-muted-foreground">{user.displayName}</span>
              <Button variant="outline" onClick={() => void signOut()}>
                Se déconnecter
              </Button>
            </div>
          ) : (
            <Button asChild variant="outline">
              <Link to="/connexion">Se connecter</Link>
            </Button>
          )}
        </div>
      </header>

      <main className="mx-auto flex max-w-4xl flex-col gap-4 px-6 py-10">
        <h2 className="text-2xl font-semibold tracking-tight">
          Bienvenue dans votre espace famille
        </h2>
        <p className="max-w-2xl text-muted-foreground">
          Partagez vos envies et découvrez celles de vos proches, dans un espace privé réservé à
          votre famille.
        </p>
        <HealthIndicator />
      </main>
    </div>
  );
}
