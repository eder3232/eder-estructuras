"use client";

import { useAtomValue, useSetAtom } from "jotai";

import {
  ExamplesMenu as GenericExamplesMenu,
  ModelPersistence as GenericModelPersistence,
  ResetModelButton as GenericResetModelButton,
} from "@/components/custom/model-persistence";
import { ModelTools as GenericModelTools } from "@/components/custom/model-tools";
import { examples } from "../store/examples";
import { MODEL_KEY, isPersistedModel, saveModel, storedModelDiscarded } from "../store/persisted-model";
import { atomPersistableModel, atomReplaceModel, atomResetModel, atomRestoreModel } from "../store/persistence";

/** Las piezas genéricas de `custom/model-persistence.tsx`, con el estado de `/springs`. */
export function ModelPersistence() {
  const model = useAtomValue(atomPersistableModel);
  return (
    <GenericModelPersistence model={model} save={saveModel} storageKey={MODEL_KEY} discarded={storedModelDiscarded} />
  );
}

export function ResetModelButton() {
  const reset = useSetAtom(atomResetModel);
  const restore = useSetAtom(atomRestoreModel);
  return <GenericResetModelButton onReset={reset} onRestore={restore} />;
}

export function ExamplesMenu() {
  const replace = useSetAtom(atomReplaceModel);
  const restore = useSetAtom(atomRestoreModel);
  return <GenericExamplesMenu examples={examples} onReplace={replace} onRestore={restore} align="start" />;
}

/** Deshacer/rehacer, y el modelo como archivo o enlace. Una vez por página. */
export function ModelTools() {
  const model = useAtomValue(atomPersistableModel);
  const replace = useSetAtom(atomReplaceModel);
  const restore = useSetAtom(atomRestoreModel);
  return (
    <GenericModelTools system="springs" model={model} replace={replace} restore={restore} isModel={isPersistedModel} />
  );
}
