import { EmptyState, Screen } from '@/ui';

// Tela provisória até a Etapa 4, quando entra a lista de chamados.
export default function Index(): React.JSX.Element {
  return (
    <Screen>
      <EmptyState
        title="Prédio em Dia"
        message="A base do app está pronta. A lista de chamados chega na Etapa 4."
      />
    </Screen>
  );
}
