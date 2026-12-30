import type { Metadata } from 'next'
import Link from 'next/link'
import { BrassDefs, Keyhole, Lever } from '@/components/Doors'

export const metadata: Metadata = { title: 'Porte introuvable · Ramoul Chouaib Taki Eddine' }

/** 404 = a door that leads back to the hall. Both languages, because the visitor's choice is not known here. */
export default function NotFound() {
  return (
    <main className="scene nf">
      <BrassDefs />
      <div className="door-slot" data-sm-start="" data-lg-start="">
        <span aria-hidden className="wainscot" />
        <span aria-hidden className="spot" />
        <Link href="/" aria-label="Retour à l'accueil / Back to the home page" className="door-link block">
          <span className="frame">
            <span className="recess">
              <span className="doorway" />
              <span className="leaf">
                <span className="leaf-face">
                  <span className="panel p1" />
                  <span className="panel p2" />
                  <span className="panel p3" />
                  <span className="panel p4" />
                  <span className="panel p5" />
                  <span className="hinges" />
                  <span className="peep" />
                  <span className="plate">404</span>
                  <Lever />
                  <Keyhole />
                  <span className="leaf-shade" />
                </span>
                <span className="leaf-edge" />
              </span>
            </span>
          </span>
        </Link>
        <span aria-hidden className="contact" />
        <span aria-hidden className="brand-strip" />
        <span aria-hidden className="mat" />
        <span aria-hidden className="nf-floor" />
      </div>
      <h1 className="mt-10 text-balance font-display text-[30px] font-semibold leading-tight tracking-tight lg:text-[38px]">Cette porte n&apos;existe pas</h1>
      <p lang="en" className="mt-2 text-[15px] text-muted">
        This door does not exist
      </p>
      <Link href="/" className="pill mt-7">
        Retour au hall · Back to the hall
      </Link>
    </main>
  )
}
