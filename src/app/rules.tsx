import { useStore } from '../lib/store';
import { Screen, Txt } from '../lib/ui';
export default function Rules() {
  const { T } = useStore();
  const list: [string, string][] = [
    [T('No aceptamos', 'We refuse'), T('Marcas falsas, productos robados, alcohol, tabaco, apuestas, productos para adultos y todo lo ilegal.', 'Fake brands, stolen goods, alcohol, tobacco, gambling, adult products and anything illegal.')],
    [T('Prometemos', 'We promise'), T('Precio claro, sin intereses, sin recargos por retraso, sin anuncios y sin vender tus datos.', 'A clear price, no interest, no late fees, no ads and no selling your data.')],
    [T('Cuentas honestas', 'Honest accounts'), T('La app te ayuda a declarar bien, nunca a esconder ingresos.', 'The app helps you declare correctly, never to hide income.')],
    [T('Tus cuentas de venta', 'Your selling accounts'), T('Nunca pedimos tu contraseña de Vinted o Wallapop. Esta app es independiente de ambas.', 'We never ask for your Vinted or Wallapop password. This app is independent of both.')]];
  return <Screen onBack title={T('Nuestras reglas', 'Our rules')}>{list.map(([a, b]) => [<Txt key={a} bold size={18}>{a}</Txt>, <Txt key={b}>{b}</Txt>])}</Screen>;
}
