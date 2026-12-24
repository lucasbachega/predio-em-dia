import { screen } from '@testing-library/react-native';

import { renderWithUi } from '../../../tests/render-ui';

import { AnimatedItem } from './AnimatedItem';
import { Tag } from './Tag';

describe('Tag', () => {
  it('expõe o texto como rótulo, ou o rótulo informado', async () => {
    await renderWithUi(
      <>
        <Tag label="Alta" tone="danger" icon="alert" testID="a" />
        <Tag label="Baixa" accessibilityLabel="Urgência baixa" testID="b" />
      </>,
    );
    expect(screen.getByTestId('a').props.accessibilityLabel).toBe('Alta');
    expect(screen.getByLabelText('Urgência baixa')).toBeOnTheScreen();
  });
});

describe('AnimatedItem', () => {
  it('renderiza o conteúdo', async () => {
    await renderWithUi(
      <AnimatedItem>
        <Tag label="Item" />
      </AnimatedItem>,
    );
    expect(screen.getByText('Item')).toBeOnTheScreen();
  });
});
