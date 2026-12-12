import { QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';

import { AuthProvider } from '@/features/auth/AuthContext';
import { LoginPage } from '@/features/auth/LoginPage';
import { ProtectedRoute } from '@/features/auth/ProtectedRoute';
import { VerifyMagicLinkPage } from '@/features/auth/VerifyMagicLinkPage';
import { createQueryClient } from '@/lib/queryClient';
import { CreateFamilyPage } from '@/pages/CreateFamilyPage';
import { FamilyWishlistPage } from '@/pages/FamilyWishlistPage';
import { HomePage } from '@/pages/HomePage';

export function App() {
  const [queryClient] = useState(createQueryClient);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/connexion" element={<LoginPage />} />
            <Route path="/auth/verify" element={<VerifyMagicLinkPage />} />
            <Route
              path="/familles/nouvelle"
              element={
                <ProtectedRoute>
                  <CreateFamilyPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/f/:familyId/ma-liste"
              element={
                <ProtectedRoute>
                  <FamilyWishlistPage />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<HomePage />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
