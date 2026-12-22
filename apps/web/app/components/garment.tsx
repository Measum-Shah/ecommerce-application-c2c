import { useId } from "react";
import { fabrics, type FabricId } from "~/lib/fabrics";
import { FabricPattern } from "./fabric";

export type GarmentShape = "kurta" | "angrakha" | "shawl" | "waistcoat" | "shalwar" | "khussa" | "tote";
export type GarmentView = "front" | "back" | "detail";

type Props = {
  shape: GarmentShape;
  fabric: FabricId;
  view?: GarmentView;
  hanging?: boolean;
  /** Empty when the name is already written next to the picture. */
  label?: string;
  className?: string;
};

/**
 * Illustrated stand-in for a product photo. Sellers' own photos replace it
 * once uploads exist, so nothing else should depend on these shapes.
 */
export function Garment({ shape, fabric, view = "front", hanging = false, label = "", className = "" }: Props) {
  const id = useId();
  const cloth = fabrics[fabric];
  const fill = `url(#${id}c)`;
  const box = view === "detail" ? "120 150 160 208" : hanging ? "20 -2 360 502" : "20 20 360 480";
  return (
    <svg
      viewBox={shape === "khussa" ? (view === "detail" ? "190 90 150 130" : hanging ? "10 -62 380 345" : "10 40 380 240") : box}
      className={className}
      role={label ? "img" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        <FabricPattern id={`${id}c`} fabric={cloth} scale={0.62} />
        <linearGradient id={`${id}s`} x1="0" x2="1">
          <stop offset="0" stopColor="#0c0c2a" stopOpacity=".34" />
          <stop offset=".22" stopColor="#0c0c2a" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".1" />
          <stop offset=".78" stopColor="#0c0c2a" stopOpacity="0" />
          <stop offset="1" stopColor="#0c0c2a" stopOpacity=".34" />
        </linearGradient>
      </defs>
      {hanging && <Hanger shape={shape} />}
      <Shape shape={shape} fill={fill} shade={`url(#${id}s)`} trim={cloth.accent} dark={cloth.motif} back={view === "back"} />
    </svg>
  );
}

/** Clothes get a hanger, bags a hook, and shoes a pair of cords. */
function Hanger({ shape }: { shape: GarmentShape }) {
  const d =
    shape === "khussa"
      ? "M200 -61L118 158M200 -61L186 104"
      : shape === "tote"
        ? "M200 58c14-2 13-16 0-20V16c0-12-9-16-17-14"
        : "M200 66V34c0-9 13-9 13-20 0-9-9-15-17-13M200 42L128 80M200 42l72 38";
  return (
    <path
      d={d}
      fill="none"
      stroke="#9299bd"
      strokeWidth="5"
      strokeLinecap="round"
    />
  );
}

type Parts = { shape: GarmentShape; fill: string; shade: string; trim: string; dark: string; back: boolean };

function Shape({ shape, fill, shade, trim, dark, back }: Parts) {
  /** Paints one piece of cloth, then its shading. */
  const piece = (d: string) => (
    <>
      <path d={d} fill={fill} />
      <path d={d} fill={shade} />
    </>
  );
  const fold = { fill: "none", stroke: "#0c0c2a", strokeOpacity: 0.24, strokeWidth: 2.5, strokeLinecap: "round" } as const;

  switch (shape) {
    case "kurta":
    case "angrakha": {
      const flared = shape === "angrakha";
      const body = flared
        ? "M150 66Q200 88 250 66L292 84 284 210Q296 330 346 462Q200 494 54 462Q104 330 116 210L108 84Z"
        : "M150 66Q200 88 250 66L292 84 286 210 304 466Q200 480 96 466L114 210 108 84Z";
      return (
        <g>
          {piece("M112 82L66 118 32 300Q50 314 76 310L122 178Z")}
          {piece("M288 82L334 118 368 300Q350 314 324 310L278 178Z")}
          <path d="M34 288Q52 302 80 298" fill="none" stroke={trim} strokeWidth="7" />
          <path d="M366 288Q348 302 320 298" fill="none" stroke={trim} strokeWidth="7" />
          {piece(body)}
          {!back && <path d="M160 68Q200 116 240 68L250 66Q200 88 150 66Z" fill="#0c0c2a" fillOpacity=".55" />}
          <path d={back ? "M152 67Q200 90 248 67" : "M156 66Q200 118 244 66"} fill="none" stroke={trim} strokeWidth="6" />
          {!back && !flared && (
            <g>
              <path d="M200 92V218" stroke={trim} strokeWidth="13" />
              {[112, 142, 172, 202].map((y) => (
                <circle key={y} cx="200" cy={y} r="3.4" fill={dark} stroke="#0c0c2a" strokeOpacity=".5" />
              ))}
            </g>
          )}
          {!back && flared && (
            <g fill="none" stroke={trim}>
              <path d="M176 84Q230 150 272 208" strokeWidth="8" />
              <path d="M272 208q12 18 4 40M272 208q22 8 22 34" strokeWidth="3" />
              <path d="M115 210Q200 224 285 210" strokeWidth="6" />
            </g>
          )}
          <path
            d={flared ? "M58 450Q200 482 342 450" : "M97 454Q200 468 303 454"}
            fill="none"
            stroke={trim}
            strokeWidth="9"
          />
          <path d={flared ? "M150 236Q136 350 112 452M250 236Q264 350 288 452M200 240V464" : "M146 250Q140 360 142 452M256 260Q262 360 258 452"} {...fold} />
          {!flared && <path d="M106 340L97 454M294 340L303 454" {...fold} strokeWidth={4} />}
        </g>
      );
    }
    case "shawl":
      return (
        <g>
          {piece("M226 78Q292 74 318 92L330 420Q286 434 232 424Z")}
          {piece("M88 92Q164 68 262 84L272 452Q176 470 76 450Z")}
          <path d="M79 402Q176 420 271 404M78 420Q176 438 272 422" fill="none" stroke={trim} strokeWidth="6" />
          <path d="M130 84Q118 270 128 456M196 78Q206 270 192 460M244 82Q250 240 242 456M296 82Q304 250 294 426" {...fold} />
          <g stroke={trim} strokeWidth="3">
            {Array.from({ length: 24 }, (_, i) => (
              <path key={i} d={`M${80 + i * 8.2} ${451 + Math.sin(i / 7.6) * 9}v22`} />
            ))}
          </g>
        </g>
      );
    case "waistcoat":
      return (
        <g>
          {!back && <path d="M144 70Q200 60 256 70L244 230H156Z" fill="#0c0c2a" fillOpacity=".6" />}
          {back ? (
            piece("M140 72Q200 92 260 72L292 96Q272 150 296 196L304 396Q200 412 96 396L104 196Q128 150 108 96Z")
          ) : (
            <>
              {piece("M140 72L108 96Q128 150 104 196L94 392 198 426V236Z")}
              {piece("M260 72L292 96Q272 150 296 196L306 392 202 426V236Z")}
              <path d="M140 72L200 236 260 72" fill="none" stroke={trim} strokeWidth="6" />
              {[262, 296, 330, 364].map((y) => (
                <circle key={y} cx="192" cy={y} r="4.5" fill={trim} stroke="#0c0c2a" strokeOpacity=".6" />
              ))}
              <path d="M120 306h52M228 306h52M226 200h36" stroke={trim} strokeWidth="6" />
            </>
          )}
          <path d="M128 230Q122 320 118 392M272 230Q278 320 282 392" {...fold} />
        </g>
      );
    case "shalwar":
      return (
        <g>
          {piece("M112 74H288L346 300Q330 400 278 462H226Q214 340 200 250Q186 340 174 462H122Q70 400 54 300Z")}
          <path d="M112 74H288V96H112Z" fill={trim} />
          <path d="M122 452h52M226 452h52" stroke={trim} strokeWidth="12" />
          <path d="M150 98Q110 250 132 440M178 98Q170 200 160 300M250 98Q290 250 268 440M222 98Q230 200 240 300" {...fold} />
        </g>
      );
    case "khussa":
      return (
        <g>
          {[
            { x: 62, y: -44, o: 0.93 },
            { x: 0, y: 0, o: 1 },
          ].map(({ x, y, o }) => (
            <g key={x} transform={`translate(${x} ${y}) scale(${o})`}>
              <path d="M30 236Q150 262 308 244L312 254Q150 276 28 248Z" fill="#4b2c17" />
              <path d="M40 150Q30 200 30 238Q150 262 300 246Q346 226 336 196Q328 178 316 190Q308 206 288 200Q236 186 196 152Q150 176 96 168Z" fill={fill} />
              <path d="M40 150Q30 200 30 238Q150 262 300 246Q346 226 336 196Q328 178 316 190Q308 206 288 200Q236 186 196 152Q150 176 96 168Z" fill={shade} />
              <path d="M40 150Q66 162 96 168Q150 176 196 152Q176 138 120 140Q66 140 40 150Z" fill="#0c0c2a" fillOpacity=".72" />
              <path d="M40 151Q66 163 96 169Q150 177 196 153" fill="none" stroke={trim} strokeWidth="5" />
              <path d="M210 176Q226 214 206 244M230 190Q244 216 230 242M184 172Q198 214 178 248" fill="none" stroke={trim} strokeWidth="3.5" />
              <path d="M252 206l9 9-9 9-9-9zM276 212l7 7-7 7-7-7z" fill={trim} />
            </g>
          ))}
        </g>
      );
    case "tote":
      return (
        <g>
          <path d="M138 214Q134 60 200 60T262 214" fill="none" stroke={trim} strokeWidth="13" />
          {piece("M82 200Q200 214 318 200L334 450Q200 474 66 450Z")}
          <path d="M83 212Q200 226 317 212" fill="none" stroke={trim} strokeWidth="9" />
          <path d="M138 206v44M262 206v44" stroke={trim} strokeWidth="13" />
          <path d="M112 270Q104 360 108 446M292 280Q298 360 292 446" {...fold} />
        </g>
      );
  }
}
