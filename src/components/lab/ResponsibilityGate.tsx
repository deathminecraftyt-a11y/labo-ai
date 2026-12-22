"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const STORAGE_KEY = "labo-responsabilite-acceptee";
const TEXT_VERSION = "2026-12-22-v1";

export default function ResponsibilityGate({
  children,
}: {
  children: React.ReactNode;
}) {
  const [acceptedNow, setAcceptedNow] = useState(false);
  const [refused, setRefused] = useState(false);
  const acceptRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const storedAccepted = useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return localStorage.getItem(STORAGE_KEY) === TEXT_VERSION;
      } catch {
        return false;
      }
    },
    () => false,
  );
  const accepted = acceptedNow || storedAccepted;

  useEffect(() => {
    if (!accepted) acceptRef.current?.focus();
  }, [accepted, refused]);

  if (accepted) return <>{children}</>;

  const accept = () => {
    try {
      localStorage.setItem(STORAGE_KEY, TEXT_VERSION);
    } catch {
      // Voir ci-dessus.
    }
    setAcceptedNow(true);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "Tab" || !dialogRef.current) return;
    const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
      "button, a[href]",
    );
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto bg-black/70 p-4"
      role="presentation"
    >
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="responsabilite-titre"
        aria-describedby="responsabilite-texte"
        onKeyDown={onKeyDown}
        className="w-full max-w-lg rounded-2xl bg-white p-6 text-neutral-900 shadow-2xl dark:bg-neutral-900 dark:text-neutral-50"
      >
        <h1 id="responsabilite-titre" className="text-xl font-bold">
          Avertissement et limitation de responsabilité
        </h1>
        <div
          id="responsabilite-texte"
          className="mt-4 max-h-[50vh] space-y-3 overflow-y-auto text-sm leading-relaxed"
        >
          <p>
            Ce logiciel est fourni « en l&apos;état », sans garantie
            d&apos;aucune sorte, expresse ou implicite.
          </p>
          <p>
            L&apos;utilisation de ce logiciel se fait{" "}
            <strong>entièrement sous votre responsabilité</strong>. Nlox /
            Quantum, l&apos;auteur et les contributeurs ne pourront en aucun
            cas être tenus responsables des dommages, pertes, décisions ou
            conséquences résultant de l&apos;utilisation, de la mauvaise
            utilisation ou de l&apos;impossibilité d&apos;utiliser ce
            logiciel, y compris les actions des agents IA simulés ou
            connectés, les données traitées et les résultats obtenus.
          </p>
          <p>
            En entrant, vous acceptez d&apos;assumer seul l&apos;entière
            responsabilité de son usage et de vérifier vous-même tout résultat
            avant de vous y fier.
          </p>
        </div>

        {refused ? (
          <p
            role="alert"
            className="mt-4 rounded-lg bg-red-50 p-3 text-sm font-medium text-red-800 dark:bg-red-950 dark:text-red-200"
          >
            Vous avez refusé. L&apos;accès au site reste bloqué. Si vous
            changez d&apos;avis, cliquez sur « J&apos;accepte, entrer ».
          </p>
        ) : null}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            ref={acceptRef}
            type="button"
            onClick={accept}
            className="min-h-[44px] flex-1 rounded-xl bg-[#1D4ED8] px-4 py-3 font-semibold text-white hover:bg-[#1E40AF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2"
          >
            J&apos;accepte, entrer
          </button>
          <button
            type="button"
            onClick={() => setRefused(true)}
            className="min-h-[44px] flex-1 rounded-xl border border-neutral-300 px-4 py-3 font-semibold hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2 dark:border-neutral-700 dark:hover:bg-neutral-800"
          >
            Je refuse
          </button>
        </div>
      </div>
    </div>
  );
}
