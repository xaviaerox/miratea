'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  category?: string;
}

export const GUIDE_FAQS: FaqItem[] = [
  {
    id: 'faq-1',
    category: 'rutinas',
    question: '¿Qué pasa si un día no hace la rutina o pasamos días sin usar la app?',
    answer:
      'Nada. MIRATEA no tiene rachas ni nada que se pierda: está hecha sin mecánicas de castigo. Lumi nunca pierde nivel, no se enfada ni se pone triste. Al día siguiente se empieza de nuevo, con calma.',
  },
  {
    id: 'faq-2',
    category: 'familias',
    question: '¿Podemos llevarlo los dos padres o tutores?',
    answer:
      'Sí. Quien crea la familia va a "Familia" en su panel y pulsa "+ Código para un adulto". La otra persona se registra con ese código y los dos veréis y gestionaréis lo mismo.',
  },
  {
    id: 'faq-3',
    category: 'familias',
    question: '¿Cómo conecto la tablet o el móvil de mi hijo?',
    answer:
      'En tu panel, ve a "Familia" y pulsa "+ Código para un peque". Te dará un código de 8 caracteres. En su dispositivo, abre MIRATEA, pulsa "Unirme a mi familia" (o entra en /join) y escribe el código y su nombre. Queda conectado al momento.',
  },
  {
    id: 'faq-4',
    category: 'sparks',
    question: '¿Qué son las Sparks ✦ y cómo se piden los premios?',
    answer:
      'Las Sparks ✦ se ganan haciendo rutinas, pasos de objetivos y retos en familia. Vuestro hijo puede pedir un premio desde su pantalla. Os llega al panel, decidís cuántas Sparks cuesta y lo aprobáis con vuestro PIN. Cuando tenga las Sparks, lo canjea.',
  },
  {
    id: 'faq-5',
    category: 'seguridad',
    question: '¿Qué datos de mi familia llegan a la inteligencia artificial?',
    answer:
      'Ninguno que diga quién es vuestro hijo (por eso lo llamamos Zero-PII). Antes de pedir nada a la IA, un filtro (PiiSanitizer) cambia su nombre y los datos de la familia por marcadores como [CHILD_NAME]. Cuando llega la respuesta, el nombre se vuelve a poner solo en vuestra pantalla.',
  },
  {
    id: 'faq-6',
    category: 'seguridad',
    question: '¿Para qué sirve el PIN de padres y qué hago si lo olvido?',
    answer:
      'El PIN de 4 números protege lo delicado: crear códigos para nuevos miembros, aprobar premios y descargar informes en PDF. Si lo olvidas, puedes cambiarlo en "Familia" → "PIN de padres" escribiendo la contraseña de tu cuenta.',
  },
  {
    id: 'faq-7',
    category: 'accesibilidad',
    question: '¿Cómo pongo la letra para dislexia o quito animaciones?',
    answer:
      'Las dos opciones están en la pestaña de Ajustes de la pantalla de tu hijo. Con un toque se activa la letra OpenDyslexic o "Menos movimiento", que quita animaciones y efectos.',
  },
];

interface GuideFaqProps {
  filterCategory?: string;
}

export function GuideFaq({ filterCategory }: GuideFaqProps) {
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({ 'faq-1': true });

  const toggle = (id: string) => {
    setOpenIds(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const filteredFaqs = filterCategory && filterCategory !== 'todos' && filterCategory !== 'faq'
    ? GUIDE_FAQS.filter(faq => faq.category === filterCategory)
    : GUIDE_FAQS;

  if (filteredFaqs.length === 0) {
    return null;
  }

  return (
    <div className="space-y-3">
      {filteredFaqs.map(faq => {
        const isOpen = !!openIds[faq.id];

        return (
          <div
            key={faq.id}
            className="bg-white rounded-2xl border border-stone-200/90 shadow-soft overflow-hidden transition-all"
          >
            <button
              onClick={() => toggle(faq.id)}
              className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-stone-50/80 transition-colors cursor-pointer"
              aria-expanded={isOpen}
            >
              <span className="font-semibold text-stone-800 text-sm md:text-base">
                {faq.question}
              </span>
              <ChevronDown
                className={`w-5 h-5 text-stone-400 shrink-0 transition-transform duration-200 ${
                  isOpen ? 'rotate-180 text-teal-700' : ''
                }`}
              />
            </button>

            {isOpen && (
              <div className="px-5 pb-4 pt-1 text-sm text-stone-600 leading-relaxed border-t border-stone-100 bg-stone-50/40 animate-fade-in">
                {faq.answer}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
