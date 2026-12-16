import { figureSprite } from "@/lib/gym/figure/render";

/** Arte das peças dos bonecos, uma vez para todas as telas da Academia (cada boneco só aponta para ela). */
export default function AcademiaLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div aria-hidden dangerouslySetInnerHTML={{ __html: figureSprite() }} />
      {children}
    </>
  );
}
