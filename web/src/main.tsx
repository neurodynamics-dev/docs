import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { ApiProvider } from './api/contexto';
import { escolherApi } from './api';
import { criarRouter } from './rotas';
import { ligarLinks } from './nro';
import './estilos/index.css';

const api = escolherApi();
const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, staleTime: 5_000 } },
});
const router = criarRouter(queryClient);
ligarLinks(para => void router.navigate({ href: para }));

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <ApiProvider api={api}>
      <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
      </QueryClientProvider>
    </ApiProvider>
  </StrictMode>,
);
