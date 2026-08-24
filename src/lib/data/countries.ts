/** Países com DDI, para o seletor de número de celular no cadastro. Lista enxuta —
 * cobre a rede atual da MOX e os mercados mais prováveis, não é uma lista exaustiva de países. */
export interface CountryDial {
  name: string;
  dial: string;
  flag: string;
}

export const countryDials: CountryDial[] = [
  { name: "Brasil", dial: "+55", flag: "🇧🇷" },
  { name: "Estados Unidos", dial: "+1", flag: "🇺🇸" },
  { name: "México", dial: "+52", flag: "🇲🇽" },
  { name: "Chile", dial: "+56", flag: "🇨🇱" },
  { name: "Argentina", dial: "+54", flag: "🇦🇷" },
  { name: "Peru", dial: "+51", flag: "🇵🇪" },
  { name: "Colômbia", dial: "+57", flag: "🇨🇴" },
  { name: "Portugal", dial: "+351", flag: "🇵🇹" },
  { name: "Espanha", dial: "+34", flag: "🇪🇸" },
  { name: "Alemanha", dial: "+49", flag: "🇩🇪" },
  { name: "Emirados Árabes Unidos", dial: "+971", flag: "🇦🇪" },
  { name: "China", dial: "+86", flag: "🇨🇳" },
];
