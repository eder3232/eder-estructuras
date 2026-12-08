// El parser de expresiones de mathjs, aparte: pesa ~450 KB y se carga solo
// cuando hace falta (ver `formula.ts`). Nada más debe importar este archivo.
export { evaluate } from "mathjs";
