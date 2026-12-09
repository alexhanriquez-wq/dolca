# Base para páginas de Pymes Lite

Plantilla para crear la página web de un comercio que se actualiza desde **Pymes Lite** (menú **Tienda web**).

- **Diseño y textos:** variante minimalista de Dolca, con tipografía gruesa, fondo fucsia oscuro y tonos rosas coordinados. Incluye una ilustración vectorial animada en la portada, diseño adaptado a celulares, tarjetas redondeadas y animación al agregar productos al carrito.
- **Lógica:** la de la web de referencia de Pymes (`pymes/JS`), que entiende todo lo que publica Pymes Lite.
- **Identidad:** Dolca, heladería de barrio.

## Qué escribe Pymes Lite en el repositorio

Los tres archivos van juntos en la misma carpeta (la raíz del sitio):

| Archivo | Lo escribe Pymes Lite desde… | Qué usa la página |
|---|---|---|
| `productos.json` | Tienda web → Publicar | Catálogo indexado por código de barras: `nombre`, `categoria`, `imagen`, `descripcion`, `presentacion` (“Por kg”…), `precio_minorista`, `oferta` + `precio_oferta` / `precio_anterior`, `precio_mayorista` + `cantidad_mayorista`, `destacado` y `publicado` (si es `false`, la página lo oculta). |
| `contacto.json` | Tienda web → Contacto y horarios | WhatsApp de contacto, email, dirección, **localidad**, enlace de Google Maps y horarios por día. |
| `pedidos.json` | Tienda web → Contacto y horarios | `telefono_pedidos`: el WhatsApp al que el carrito manda los pedidos. |

Pymes Lite conserva los campos que no conoce, así que se puede agregar información extra a esos archivos sin que se pierda.

Los archivos JSON incluidos en esta copia son una instantánea del sitio publicado al momento de crearla. Para mantener esta versión actualizada, conectá Pymes Lite al repositorio de esta variante y volvé a publicar el catálogo y los datos de contacto.

## Crear la página de un comercio nuevo

1. Copiá esta carpeta completa con el nombre del comercio (por ejemplo `PAGINAS/AlmacenDonPedro`).
2. Cambiá la identidad:
   - `js/products.js` → `BUSINESS_NAME` (va en la página y en cada pedido).
   - En los 6 `.html` (incluido `pages/admin.html`): actualizá “Dolca” en `<title>`, la descripción y la marca; el subtítulo “HELADERÍA” y los textos del rubro según el comercio.
   - `manifest.webmanifest` → `name`, `short_name` y `description`.
   - `assets/logo.svg` → el logo del comercio (cuadrado). Si es PNG, actualizá también las referencias en los `.html`, el `manifest` y el `service-worker.js`.
   - Colores: las variables de `:root` al principio de `css/style.css` (`--violet`, `--violet-deep`, `--violet-mid`…) y el `theme-color` de los `.html` y del `manifest`.
   - `service-worker.js` → cambiá `CACHE_NAME` (por ejemplo `almacen-don-pedro-v1`) y subí el número cada vez que cambies archivos del sitio.
3. Subí la carpeta a un repositorio nuevo de GitHub y activá GitHub Pages (Settings → Pages → rama `main`, carpeta raíz).
4. Armá el archivo de conexión con el **Configurador web** (`ConfiguradorWebPymes.exe`): el repositorio, la rama, el archivo `productos.json` (raíz), el token y Cloudinary. Exportalo y en la PC del negocio importalo en Pymes Lite (Ajustes → Importar configuración de la página web).
5. Desde Pymes Lite: cargá **Contacto y horarios** (incluido el WhatsApp de pedidos) y **Publicá** el catálogo. Para quitar productos de muestra que ya estén publicados, despublicalos o eliminalos antes de volver a publicar.

Mientras `pedidos.json` no tenga un teléfono válido, el carrito avisa que no puede enviar el pedido.

## Probar en la PC

Las páginas cargan los JSON con `fetch`, así que no funcionan abriendo el `.html` con doble clic. Levantá un servidor en esta carpeta:

```bash
python -m http.server 8000
```

y abrí `http://localhost:8000`.
