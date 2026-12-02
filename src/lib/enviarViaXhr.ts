/** POST de FormData com progresso (fetch não expõe progresso de envio). */
export function enviarViaXhr<T>(url: string, formData: FormData, aoProgredir: (percentual: number) => void) {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) aoProgredir(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      let corpo: Record<string, unknown> = {};
      try {
        corpo = JSON.parse(xhr.responseText);
      } catch {
        // resposta vazia/inválida — cai no tratamento de erro abaixo
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(corpo as T);
      } else {
        reject(new Error((corpo.error as string) || "Erro ao enviar o arquivo."));
      }
    };
    xhr.onerror = () => reject(new Error("Erro de rede ao enviar o arquivo."));
    xhr.send(formData);
  });
}
