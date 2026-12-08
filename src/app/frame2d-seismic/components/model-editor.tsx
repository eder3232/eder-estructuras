"use client";

import { useSetAtom } from "jotai";

import { ModelEditor as Frame2DModelEditor } from "@/app/frame2d/components/model-editor";
import { atomNodalLoadsBase } from "../store/model";
import { CaseSchema } from "./case-schema";

/**
 * El editor de `/frame2d` sobre el esquema del sismo (con su selector de caso).
 * Las cargas en nudos de cada caso cuelgan de los nudos: se van con el nudo, y
 * con todos al generar una estructura nueva.
 */
export function ModelEditor() {
  const setNodalLoads = useSetAtom(atomNodalLoadsBase);
  return (
    <Frame2DModelEditor
      withLoads={false}
      schema={(edit) => <CaseSchema edit={edit} />}
      onNodeRemoved={(id) => setNodalLoads((loads) => loads.filter((load) => load.nodeId !== id))}
      onGenerated={() => setNodalLoads([])}
    />
  );
}
