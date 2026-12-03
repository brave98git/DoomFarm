import React from "react";
import { Pressable } from "react-native";
import { T, langNames } from "../components/ui";
import { Sheet, Choices } from "../components/Fields";
import { Form } from "../pages/RecordEditorPage";
import { Detail } from "../pages/RecordDetailPage";
import type { WorkspaceController } from "../state/controller";

export function WorkspaceDialogs({
  workspace,
}: {
  workspace: WorkspaceController;
}) {
  const {
    width,
    message,
    Msg,
    modal,
    M,
    notify,
    langs,
    L,
    lang,
    Lang,
    update,
    profile,
    d,
    uid,
    role,
    save,
    remove,
    edit,
  } = workspace;
  const small = width < 768;

  return (
    <>
      {!!message && (
        <Pressable
          accessibilityRole="alert"
          onPress={() => Msg("")}
          style={{
            position: "absolute",
            ...(uid ? { bottom: small ? 64 : 18 } : { top: small ? 8 : 14 }),
            alignSelf: "center",
            maxWidth: "92%",
            paddingHorizontal: 14,
            paddingVertical: 9,
            borderRadius: 12,
            backgroundColor: "#204731",
            zIndex: 100,
            shadowColor: "#000",
            shadowOpacity: 0.2,
            shadowRadius: 10,
            elevation: 6,
          }}
        >
          <T color="white" bold size={12.5}>
            {message}
          </T>
        </Pressable>
      )}

      {langs && (
        <Sheet title="Language" onClose={() => L(false)}>
          <Choices
            items={langNames}
            value={langNames[lang]}
            onChange={async (s) => {
              const language = langNames.indexOf(s);
              Lang(language);
              L(false);
              try {
                await update({ ...profile, language });
              } catch (e: any) {
                notify(e.message);
              }
            }}
          />
        </Sheet>
      )}

      {modal?.type === "edit" && (
        <Form
          key={modal.kind + String(modal.initial?.id || "new")}
          kind={modal.kind}
          initial={modal.initial}
          d={d}
          uid={uid}
          role={role}
          onSave={save}
          onClose={() => M(null)}
        />
      )}

      {modal?.type === "detail" && modal.r && (
        <Detail
          kind={modal.kind}
          r={d[modal.kind].find((r) => r.id === modal.r?.id) || modal.r}
          d={d}
          edit={edit}
          uid={uid}
          role={role}
          save={save}
          remove={remove}
          close={() => M(null)}
          notify={notify}
        />
      )}
    </>
  );
}
