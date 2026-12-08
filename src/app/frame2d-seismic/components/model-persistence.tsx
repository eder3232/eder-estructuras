"use client";

import { useAtomValue, useSetAtom } from "jotai";

import {
  ExamplesMenu as GenericExamplesMenu,
  ModelPersistence as GenericModelPersistence,
  ResetModelButton as GenericResetModelButton,
} from "@/components/custom/model-persistence";
import { ModelTools as GenericModelTools } from "@/components/custom/model-tools";
import { seismicExamples } from "../store/examples";
import {
  SEISMIC_MODEL_KEY,
  atomReplaceSeismicModel,
  atomResetSeismicModel,
  atomRestoreSeismicModel,
  atomSeismicPersistable,
  isPersistedSeismicModel,
  saveSeismicModel,
  storedSeismicModelDiscarded,
} from "../store/persistence";

/**
 * Las piezas genéricas de `custom/model-persistence.tsx`, con el modelo
 * sísmico y **su** clave. La de `/frame2d` no se puede montar acá: guardaría
 * este pórtico encima del de `/frame2d`.
 */
export function ModelPersistence() {
  const model = useAtomValue(atomSeismicPersistable);
  return (
    <GenericModelPersistence
      model={model}
      save={saveSeismicModel}
      storageKey={SEISMIC_MODEL_KEY}
      discarded={storedSeismicModelDiscarded}
    />
  );
}

export function ResetModelButton() {
  const reset = useSetAtom(atomResetSeismicModel);
  const restore = useSetAtom(atomRestoreSeismicModel);
  return <GenericResetModelButton onReset={reset} onRestore={restore} />;
}

export function ExamplesMenu() {
  const replace = useSetAtom(atomReplaceSeismicModel);
  const restore = useSetAtom(atomRestoreSeismicModel);
  // `start`, como en `/frame2d`: con el párrafo largo los botones bajan debajo del título.
  return <GenericExamplesMenu examples={seismicExamples} onReplace={replace} onRestore={restore} align="start" />;
}

/** Deshacer/rehacer, y el modelo como archivo o enlace. Una vez por página. */
export function ModelTools() {
  const model = useAtomValue(atomSeismicPersistable);
  const replace = useSetAtom(atomReplaceSeismicModel);
  const restore = useSetAtom(atomRestoreSeismicModel);
  return (
    <GenericModelTools
      system="frame2d-seismic"
      model={model}
      replace={replace}
      restore={restore}
      isModel={isPersistedSeismicModel}
    />
  );
}
