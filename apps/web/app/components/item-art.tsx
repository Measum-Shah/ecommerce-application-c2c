import { useId } from "react";
import { finishes, type FinishId } from "~/lib/finishes";
import { PatternFill } from "./pattern";

export type ItemShape =
  | "kurta" | "angrakha" | "shawl" | "waistcoat" | "shalwar" | "khussa" | "tote"
  | "phone" | "headphones" | "lamp" | "pot" | "chair" | "books" | "bat" | "bottle";
export type ItemView = "front" | "back" | "detail";

/** x, y, width, height of each drawing. Standing goods are cropped tight so they sit on a shelf. */
const boxes: Record<ItemShape, [number, number, number, number]> = {
  kurta: [20, 40, 360, 450], angrakha: [20, 40, 360, 450], shawl: [60, 60, 290, 420], waistcoat: [70, 50, 260, 390],
  shalwar: [40, 60, 320, 410], khussa: [20, 84, 366, 192], tote: [58, 48, 284, 420],
  phone: [124, 84, 152, 322], headphones: [76, 96, 248, 262], lamp: [96, 50, 208, 402], pot: [64, 118, 272, 272],
  chair: [84, 40, 232, 424], books: [66, 212, 268, 190], bat: [150, 12, 100, 476], bottle: [142, 96, 116, 316],
};

/** Where to zoom in when the middle of the drawing is empty or dull. */
const closeUps: Partial<Record<ItemShape, [number, number, number, number]>> = {
  phone: [130, 92, 104, 104], headphones: [78, 214, 130, 130], chair: [92, 196, 130, 130], khussa: [190, 120, 130, 130],
};

const hangs: ItemShape[] = ["kurta", "angrakha", "shawl", "waistcoat", "shalwar"];
export const canHang = (shape: ItemShape) => hangs.includes(shape);

type Props = {
  shape: ItemShape;
  finish: FinishId;
  view?: ItemView;
  hanging?: boolean;
  /** Empty when the name is already written next to the picture. */
  label?: string;
  className?: string;
};

/**
 * Illustrated stand-in for a product photo. Sellers' own photos replace it
 * once uploads exist, so nothing else should depend on these shapes.
 */
export function ItemArt({ shape, finish, view = "front", hanging = false, label = "", className = "" }: Props) {
  const id = useId();
  const look = finishes[finish];
  const [x, y, w, h] = boxes[shape];
  // A phone screen says little up close, so its close-up is the camera side.
  const phoneCloseUp = shape === "phone" && view === "detail";
  const box = view === "detail" ? closeUps[shape] ?? [x + w * 0.3, y + h * 0.24, w * 0.42, h * 0.42] : hanging ? [20, -2, 360, 502] : [x, y, w, h];
  return (
    <svg
      viewBox={box.join(" ")}
      preserveAspectRatio={view === "detail" ? "xMidYMid slice" : undefined}
      className={className}
      role={label ? "img" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        <PatternFill id={`${id}c`} finish={look} scale={0.62} />
        <linearGradient id={`${id}s`} x1="0" x2="1">
          <stop offset="0" stopColor="#0c0c2a" stopOpacity=".34" />
          <stop offset=".22" stopColor="#0c0c2a" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".1" />
          <stop offset=".78" stopColor="#0c0c2a" stopOpacity="0" />
          <stop offset="1" stopColor="#0c0c2a" stopOpacity=".34" />
        </linearGradient>
      </defs>
      {hanging && (
        <path d="M200 66V34c0-9 13-9 13-20 0-9-9-15-17-13M200 42L128 80M200 42l72 38" fill="none" stroke="#9299bd" strokeWidth="5" strokeLinecap="round" />
      )}
      <Shape shape={shape} fill={`url(#${id}c)`} shade={`url(#${id}s)`} trim={look.accent} dark={look.motif} back={view === "back" || phoneCloseUp} />
    </svg>
  );
}

type Parts = { shape: ItemShape; fill: string; shade: string; trim: string; dark: string; back: boolean };

function Shape({ shape, fill, shade, trim, dark, back }: Parts) {
  /** Paints one part, then its shading. */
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
    case "phone": {
      const body = "M152 88H248Q272 88 272 112V378Q272 402 248 402H152Q128 402 128 378V112Q128 88 152 88Z";
      return back ? (
        <g>
          {piece(body)}
          <rect x="142" y="104" width="62" height="92" rx="18" fill={dark} />
          {[128, 170].map((cy) => <g key={cy}><circle cx="173" cy={cy} r="17" fill="#0c0c18" /><circle cx="173" cy={cy} r="8" fill="#33406e" /><circle cx="169" cy={cy - 4} r="2.6" fill="#fff" /></g>)}
          <circle cx="220" cy="122" r="6" fill="#fff4cf" />
        </g>
      ) : (
        <g>
          {piece(body)}
          <rect x="137" y="97" width="126" height="296" rx="16" fill="#17173a" />
          <circle cx="200" cy="286" r="56" fill="#c81e3a" />
          <path d="M137 300Q200 250 263 312V377Q263 393 247 393H153Q137 393 137 377Z" fill="#ffb21a" />
          <path d="M137 340Q196 300 263 352V377Q263 393 247 393H153Q137 393 137 377Z" fill="#0b7a54" />
          <circle cx="200" cy="111" r="5" fill="#050510" />
          <path d="M168 158h64M178 174h44" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
        </g>
      );
    }
    case "headphones":
      return (
        <g>
          <path d="M104 262Q92 108 200 108T296 262" fill="none" stroke={dark} strokeWidth="20" />
          <path d="M126 176Q146 122 200 122T274 176" fill="none" stroke={trim} strokeWidth="9" strokeLinecap="round" />
          <path d="M118 236Q152 236 152 262V326Q152 350 118 350Z" fill="#17173a" />
          <path d="M282 236Q248 236 248 262V326Q248 350 282 350Z" fill="#17173a" />
          {piece("M122 230Q80 236 80 292T122 354Z")}
          {piece("M278 230Q320 236 320 292T278 354Z")}
          <circle cx="100" cy="292" r="7" fill={trim} /><circle cx="300" cy="292" r="7" fill={trim} />
        </g>
      );
    case "lamp":
      return (
        <g>
          <path d="M194 232h12v150h-12z" fill="#8d7a63" />
          <path d="M200 262Q246 270 236 316T214 384H186Q172 360 164 316T200 262Z" fill="#0d6b7a" />
          <path d="M176 316Q200 330 226 312" fill="none" stroke="#ffb21a" strokeWidth="7" />
          <path d="M150 384H250Q262 384 264 400V448H136V400Q138 384 150 384Z" fill="#8d7a63" />
          <path d="M136 430H264V448H136Z" fill="#6d5c48" />
          {piece("M146 56H254L300 240Q200 262 100 240Z")}
          <path d="M147 62H253M103 230Q200 252 297 230" fill="none" stroke={trim} strokeWidth="9" />
        </g>
      );
    case "pot":
      return (
        <g>
          {piece("M112 212Q68 252 74 306 82 386 200 386T326 306Q332 252 288 212Z")}
          <path d="M80 280Q200 312 320 280M78 304Q200 338 322 304" fill="none" stroke={trim} strokeWidth="6" />
          <path d="M98 296l14 9-14 9M150 306l14 9-14 9M204 309l14 9-14 9M258 302l14 9-14 9" fill="none" stroke={trim} strokeWidth="5" />
          {piece("M100 190H300Q308 212 288 218H112Q92 212 100 190Z")}
          {piece("M118 190Q130 150 200 148T282 190Z")}
          <path d="M186 150Q180 122 200 122T214 150Z" fill={dark} />
        </g>
      );
    case "chair":
      return (
        <g>
          <path d="M100 48h20l4 208h-20zM300 48h-20l-4 208h20z" fill={dark} />
          <path d="M112 66H288V96H112zM114 184H286V204H114z" fill={dark} />
          {[140, 172, 204, 236].map((sx) => <path key={sx} d={`M${sx} 96h20v90h-20z`} fill={fill} />)}
          <path d="M120 292L112 460H94L100 292zM280 292L288 460H306L300 292zM148 292l-4 120h-14l2-120zM252 292l4 120h14l-2-120z" fill={dark} />
          <path d="M104 366H296V378H104z" fill={fill} />
          {piece("M104 250H296L312 292H88Z")}
          <path d="M88 292H312V306H88Z" fill={dark} />
          <path d="M112 240H288Q298 240 300 256L304 276H96L100 256Q102 240 112 240Z" fill={trim} />
        </g>
      );
    case "books":
      return (
        <g>
          {[
            { bx: 74, by: 356, bw: 252, bh: 42, c: "#17173a" },
            { bx: 88, by: 312, bw: 226, bh: 44, c: fill },
            { bx: 78, by: 276, bw: 232, bh: 36, c: "#c81e3a" },
            { bx: 100, by: 246, bw: 206, bh: 30, c: "#ffb21a" },
            { bx: 90, by: 216, bw: 200, bh: 30, c: "#0b7a54" },
          ].map(({ bx, by, bw, bh, c }) => (
            <g key={by}>
              <path d={`M${bx} ${by}h${bw}v${bh}h${-bw}q-10 ${-bh / 2} 0 ${-bh}z`} fill={c} />
              {back ? (
                <path d={`M${bx + 8} ${by + 5}h${bw - 8}v${bh - 10}h${8 - bw}z`} fill="#f3eddc" />
              ) : (
                <path d={`M${bx + 24} ${by}v${bh}M${bx + bw - 20} ${by}v${bh}M${bx + 60} ${by + bh / 2}h${bw * 0.42}`} stroke="#fff" strokeOpacity=".8" strokeWidth="4" />
              )}
            </g>
          ))}
        </g>
      );
    case "bat":
      return (
        <g>
          <path d="M191 16h18l3 134h-24z" fill={trim} />
          <path d="M190 34h20M190 54h20M189 74h22M189 94h22M188 114h24M188 134h24" stroke="#0c0c2a" strokeOpacity=".4" strokeWidth="4" />
          {piece("M188 146h24q32 18 32 44v262q-2 32-44 32t-44-32V190q0-26 32-44z")}
          <path d="M176 200v262M192 176v300M208 176v300M225 200v262" stroke={dark} strokeWidth="2" opacity=".6" />
          {back ? <path d="M200 170v300" stroke={dark} strokeWidth="14" /> : (
            <><path d="M158 226h84v74h-84z" fill="#c81e3a" /><path d="M200 236l8 18 19 2-14 13 4 19-17-10-17 10 4-19-14-13 19-2z" fill="#fff" /></>
          )}
        </g>
      );
    case "bottle":
      return (
        <g>
          <path d="M194 128h12v40h-12zM162 100h50q8 0 8 9v22h-26v-13h-32z" fill={dark} />
          <path d="M176 156h48v26h-48z" fill={dark} />
          {piece("M176 178h48q30 14 30 44v170q0 16-16 16h-76q-16 0-16-16V222q0-30 30-44z")}
          <path d="M146 258h108v104H146z" fill={trim} />
          {!back && <g fill={dark}><path d="M200 274c10 9 10 21 0 31-10-10-10-22 0-31z" /><path d="M172 292c14-1 23 6 26 18-14 0-23-6-26-18zM228 292c-14-1-23 6-26 18 14 0 23-6 26-18z" /><path d="M170 326h60v5h-60zM180 340h40v5h-40z" /></g>}
        </g>
      );
  }
}
