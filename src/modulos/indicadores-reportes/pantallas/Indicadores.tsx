import { Pagina } from '@/compartido/componentes/Pagina';
import { textos } from '@/compartido/textos/textos';
export function Indicadores(){return <Pagina titulo={textos.titulos.indicadores} subtitulo={textos.subtitulos.indicadores} roles={['administrador','talento_humano','jefe']}><p>{textos.sistema.sinDatos}</p></Pagina>;}