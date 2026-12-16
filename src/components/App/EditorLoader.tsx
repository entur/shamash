import { useImperativeHandle, type Ref } from 'react';
import { useGraphiQL, useGraphiQLActions } from '@graphiql/react';
import type { EditorContent } from '../../utils/editorContent';

export interface EditorLoaderHandle {
  /** Returns false, and does nothing, if the editors are not ready yet. */
  load: (content: EditorContent) => boolean;
}

// GraphiQL reads its initial* props only once. This replaces what the editors
// hold after that. Must be a child of <GraphiQL>.
export const EditorLoader = ({ ref }: { ref: Ref<EditorLoaderHandle> }) => {
  const { queryEditor, variableEditor, headerEditor, activeTabIndex } =
    useGraphiQL((state) => ({
      queryEditor: state.queryEditor,
      variableEditor: state.variableEditor,
      headerEditor: state.headerEditor,
      activeTabIndex: state.activeTabIndex,
    }));
  const { addTab, closeTab, setOperationName } = useGraphiQLActions();

  useImperativeHandle(
    ref,
    () => ({
      load: ({ query, variables, operationName }) => {
        if (!queryEditor || !variableEditor) return false;

        // GraphiQL has no action that clears the last response (its status and
        // table view too), but a new tab has none. It also stops a running
        // request or subscription. Headers often hold credentials: keep them.
        const headers = headerEditor?.getValue() ?? '';
        addTab();
        closeTab(activeTabIndex);

        queryEditor.setValue(query);
        variableEditor.setValue(variables);
        headerEditor?.setValue(headers);
        if (operationName) setOperationName(operationName);
        return true;
      },
    }),
    [
      queryEditor,
      variableEditor,
      headerEditor,
      activeTabIndex,
      addTab,
      closeTab,
      setOperationName,
    ]
  );

  return null;
};
