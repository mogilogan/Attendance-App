// Neumorphic style: everything is cut from one soft surface. Raised parts can be
// pressed, sunken parts hold input. Text and states use solid, readable colours,
// because soft shadows alone are too faint to show what is selected.
export const colors = {
  surface: '#E7ECF1',
  text: '#1F2D3A',
  muted: '#526173',
  faint: '#D3DBE4',
  accent: '#1B7A55',
  onAccent: '#FFFFFF',
  danger: '#B42318',
  warning: '#8F5200',
  p: '#1B7A55',
  a: '#B42318',
  l: '#8F5200',
  e: '#1D5FA8',
};

export const fonts = {
  regular: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  heavy: 'Nunito_800ExtraBold',
};

const DARK = '#BFC8D3';
const LIGHT = '#FFFFFF';
export const shadows = {
  raised: { boxShadow: `6px 6px 14px ${DARK}, -6px -6px 14px ${LIGHT}` },
  low: { boxShadow: `3px 3px 7px ${DARK}, -3px -3px 7px ${LIGHT}` },
  sunken: { boxShadow: `inset 3px 3px 6px ${DARK}, inset -3px -3px 6px ${LIGHT}` },
  accent: { boxShadow: `4px 4px 10px #A9BDB6, -4px -4px 10px ${LIGHT}` },
};
