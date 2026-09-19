import JSZip from "jszip";
/** Read only supported source entries; never extract filesystem paths or execute archive content. */
export async function expandImports(inputs: File[]): Promise<File[]> {
  const result: File[] = [];
  for (const input of inputs) {
    if (!/\.zip$/i.test(input.name)) {
      result.push(input);
      continue;
    }
    if (input.size > 12 * 1024 * 1024)
      throw Error("Project ZIPs must be smaller than 12 MB.");
    const zip = await JSZip.loadAsync(await input.arrayBuffer()),
      entries = Object.values(zip.files);
    if (entries.length > 100)
      throw Error("Project ZIPs can contain at most 100 entries.");
    let total = 0;
    let expanded = 0;
    const names = new Set<string>();
    let count = 0;
    for (const file of entries) {
      const original =
        (file as unknown as { unsafeOriginalName?: string })
          .unsafeOriginalName || file.name;
      if (
        original.includes("\\") ||
        original.startsWith("/") ||
        /^[a-z]:/i.test(original) ||
        original.split("/").includes("..") ||
        original.includes("\0")
      )
        throw Error(
          "Unsafe archive path. Use a ZIP with relative document filenames.",
        );
      const key = original.toLowerCase();
      if (names.has(key))
        throw Error("The archive contains duplicate filenames.");
      names.add(key);
      if (file.dir) continue;
      const declared =
        (file as unknown as { _data?: { uncompressedSize?: number } })._data
          ?.uncompressedSize ?? 0;
      if (typeof declared !== "number" || declared < 0)
        throw Error("The archive has an invalid size record.");
      total += declared;
      if (total > 32 * 1024 * 1024)
        throw Error("Expanded project exceeds 32 MB.");
      if (
        !/\.(md|markdown|txt|css|studio\.json)$/i.test(file.name) ||
        /(^|\/)README\.txt$/i.test(file.name)
      )
        continue;
      const limit = /\.css$/i.test(file.name)
        ? 100000
        : /\.studio\.json$/i.test(file.name)
          ? 300000
          : 8 * 1024 * 1024;
      if (declared > limit)
        throw Error(`${file.name} exceeds the import size limit.`);
      const bytes = await new Promise<Uint8Array>((resolve, reject) => {
        const parts: Uint8Array[] = [];
        let received = 0;
        const stream = (
          file as unknown as {
            internalStream: (
              type: string,
            ) => JSZip.JSZipStreamHelper<Uint8Array>;
          }
        ).internalStream("uint8array");
        stream.on("data", (chunk) => {
          received += chunk.length;
          if (received > limit) {
            stream.pause();
            reject(Error("Expanded entry exceeds the import size limit."));
            return;
          }
          parts.push(chunk);
        });
        stream.on("error", reject);
        stream.on("end", () => {
          const out = new Uint8Array(received);
          let offset = 0;
          for (const part of parts) {
            out.set(part, offset);
            offset += part.length;
          }
          resolve(out);
        });
        stream.resume();
      });
      expanded += bytes.length;
      if (expanded > 32 * 1024 * 1024)
        throw Error("Expanded project exceeds 32 MB.");
      result.push(
        new File([bytes as BlobPart], file.name, {
          type: /\.css$/i.test(file.name) ? "text/css" : "text/plain",
        }),
      );
      count++;
    }
    if (!count) throw Error("No Markdown or CSS source was found in this ZIP.");
  }
  return result;
}
