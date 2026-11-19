export function cabecera(titulo: string, descripcion: string) {
  return {
    meta: [
      { title: `${titulo} – SITAP` },
      { name: "description", content: descripcion },
      { property: "og:title", content: `${titulo} – SITAP` },
      { property: "og:description", content: descripcion },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
