/**
 * Public website contents (CU-015, RQNF-022). These are the initial values,
 * taken from the DAS (§5.3) and the Penpot mockups; staff edit them later
 * from /gestion/contenidos without touching code. The seed copies them to
 * the `contenidos` table, and the site falls back to them if a key is missing.
 */
export type Contenidos = {
  empresa: { nombre: string; razonSocial: string; lema: string; aniosExperiencia: number };
  contacto: {
    direccion: string;
    telefonos: string[];
    whatsapp: string;
    email: string;
    indicaciones: string;
    mapa: { consulta: string; lat: number | null; lon: number | null };
  };
  inicio: {
    etiqueta: string;
    titular: string;
    subtitulo: string;
    ventajas: string[];
    pasos: { titulo: string; texto: string }[];
  };
  servicios: { tipo: "CARGA_COMPLETA" | "GRUPAJE" | "CARGA_PARCIAL"; titulo: string; texto: string }[];
  quienes_somos: {
    subtitulo: string;
    parrafos: string[];
    valores: { titulo: string; texto: string }[];
    departamentos: { nombre: string; texto: string }[];
  };
  legal: { aviso: string; privacidad: string; cookies: string };
};

export type ClaveContenido = keyof Contenidos;

export const CONTENIDOS_PREDETERMINADOS: Contenidos = {
  empresa: {
    nombre: "Grupo Gametrans",
    razonSocial: "Grupo Gametrans, S.L.",
    lema: "Operador logístico · Sevilla",
    aniosExperiencia: 35,
  },
  contacto: {
    direccion: "Av. Averroes nº 8, Edificio Acrópolis, 1ª planta, Mód. 106 · 41020 Sevilla",
    telefonos: ["954 999 138", "674 270 226"],
    whatsapp: "674 270 301",
    email: "administration@grupogametrans.com",
    indicaciones: "Acceso fácil desde la ronda SE-30, junto al Edificio Acrópolis (Sevilla Este).",
    mapa: { consulta: "Avenida de Averroes 8, 41020 Sevilla", lat: 37.40882, lon: -5.94471 },
  },
  inicio: {
    etiqueta: "Operador logístico en Sevilla desde hace más de 35 años",
    titular: "Operador logístico nacional de confianza",
    subtitulo: "Más de 35 años de experiencia en transporte de mercancías desde Sevilla.",
    ventajas: ["Sin necesidad de registrarte", "Confirmación por correo", "Avisos del estado del porte"],
    pasos: [
      { titulo: "Envías la solicitud", texto: "Desde la web o por teléfono. El formulario te avisa si falta algún dato antes de enviarlo." },
      { titulo: "Te confirmamos la recepción", texto: "Recibes un correo con el número de tu solicitud en cuanto llega." },
      { titulo: "Tráfico la revisa", texto: "Te aceptamos el porte o, si hace falta, te proponemos otra fecha o condiciones." },
      { titulo: "Sigues el porte", texto: "Te avisamos por correo de cada cambio de estado. Al final, una encuesta corta." },
    ],
  },
  servicios: [
    {
      tipo: "CARGA_COMPLETA",
      titulo: "Carga completa",
      texto: "Un camión entero para tu mercancía. Sale de tu almacén y va directo al destino, sin paradas para otros clientes.",
    },
    {
      tipo: "GRUPAJE",
      titulo: "Grupaje",
      texto: "Si envías poca cantidad, tu mercancía viaja junto a la de otros clientes y pagas solo por el espacio que ocupas.",
    },
    {
      tipo: "CARGA_PARCIAL",
      titulo: "Carga parcial",
      texto: "Para envíos que ocupan una parte del camión. Combinamos rutas para que llegue a tiempo y a buen precio.",
    },
  ],
  quienes_somos: {
    subtitulo: "Más de 35 años conectando empresas en toda España",
    parrafos: [
      "Grupo Gametrans es un operador logístico de ámbito nacional con sede en Sevilla y más de 35 años de experiencia en el transporte de mercancías por carretera.",
      "Coordinamos a nuestros clientes —fábricas y empresas— con una red de transportistas contratados y subcontratados de confianza, desde que nos piden el porte hasta que la mercancía se entrega en su destino.",
      "También hacemos transportes directamente sobre camión, para ganar agilidad y manipular la mercancía lo menos posible.",
    ],
    valores: [
      { titulo: "Agilidad", texto: "Respondemos rápido a cada petición y buscamos camión en el menor tiempo posible." },
      { titulo: "Velocidad", texto: "Rutas directas y transporte sobre camión para que la carga llegue cuanto antes." },
      { titulo: "Seguridad en la entrega", texto: "Seguimiento de cada porte hasta su destino y documentación completa de la entrega." },
    ],
    departamentos: [
      { nombre: "Gerencia", texto: "Dirección de la empresa y relación con los clientes." },
      { nombre: "Tráfico", texto: "Planificación de los portes y coordinación con los transportistas." },
      { nombre: "Administración", texto: "Documentación, albaranes y atención al cliente." },
      { nombre: "Contabilidad", texto: "Facturación y cobros." },
    ],
  },
  legal: {
    aviso:
      "En cumplimiento de la Ley 34/2002, de servicios de la sociedad de la información y de comercio electrónico (LSSI-CE), se informa de que este sitio web es titularidad de Grupo Gametrans, S.L.\n\n[Texto completo del aviso legal pendiente de redactar y validar por Grupo Gametrans.]",
    privacidad:
      "Grupo Gametrans, S.L. trata los datos que nos facilitas en los formularios de esta web para gestionar tus solicitudes de transporte y comunicarnos contigo, conforme al Reglamento (UE) 2016/679 (RGPD) y la Ley Orgánica 3/2018 (LOPDGDD). Los datos se guardan en servidores situados en la Unión Europea y no se ceden a terceros salvo a los transportistas que realizan el servicio. Puedes ejercer tus derechos de acceso, rectificación, supresión, oposición, limitación y portabilidad escribiendo a administration@grupogametrans.com.\n\n[Texto definitivo pendiente de validar por Grupo Gametrans.]",
    cookies:
      "Este sitio solo usa cookies técnicas, necesarias para mantener la sesión de los usuarios registrados. No usa cookies de análisis ni de publicidad, por lo que no es necesario tu consentimiento (art. 22.2 LSSI-CE). El mapa de la página de contacto se carga desde OpenStreetMap, que no instala cookies.\n\n[Texto definitivo pendiente de validar por Grupo Gametrans.]",
  },
};
