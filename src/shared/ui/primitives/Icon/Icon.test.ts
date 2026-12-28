import { ICONS } from './Icon.types';

describe('ICONS', () => {
  it('mapeia todo nome semântico para um ícone da lib', () => {
    for (const [name, source] of Object.entries(ICONS)) {
      expect(typeof source).toBe('string');
      expect(source.length).toBeGreaterThan(0);
      expect(name).not.toBe(source.toUpperCase());
    }
  });

  it('cobre um ícone para cada categoria de chamado', () => {
    for (const category of ['electrical', 'plumbing', 'gates', 'painting', 'cleaning'] as const) {
      expect(ICONS[category]).toBeDefined();
    }
  });
});
