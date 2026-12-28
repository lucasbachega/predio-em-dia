import type { ReactNode } from 'react';
import Animated, { FadeIn, FadeOut, LinearTransition, ReduceMotion } from 'react-native-reanimated';

// Entrada, saída e reposicionamento suaves para itens de lista; respeita "reduzir movimento".
const entering = FadeIn.duration(180).reduceMotion(ReduceMotion.System);
const exiting = FadeOut.duration(150).reduceMotion(ReduceMotion.System);
const layout = LinearTransition.duration(200).reduceMotion(ReduceMotion.System);

export function AnimatedItem({ children }: { readonly children: ReactNode }): React.JSX.Element {
  return (
    <Animated.View entering={entering} exiting={exiting} layout={layout}>
      {children}
    </Animated.View>
  );
}
