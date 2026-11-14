import { NextRequest, NextResponse } from "next/server";
import { parseLetterboxdArchive, generateImportPreview, LetterboxdParsedData } from "@/services/letterboxdImport";

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file") as File | null;

      if (!file) {
        return NextResponse.json({ error: "No file provided. Please upload a Letterboxd export ZIP or CSV." }, { status: 400 });
      }

      // 25MB file size limit
      if (file.size > 25 * 1024 * 1024) {
        return NextResponse.json({ error: "File exceeds 25MB size limit." }, { status: 400 });
      }

      const buffer = await file.arrayBuffer();
      const parsedData: LetterboxdParsedData = await parseLetterboxdArchive(buffer);
      const preview = generateImportPreview(parsedData);

      return NextResponse.json({
        success: true,
        preview,
        // Send back serialized parsed data for confirmation step
        parsedData: {
          ratings: parsedData.ratings,
          diary: parsedData.diary,
          watched: parsedData.watched,
          watchlist: parsedData.watchlist,
          reviews: parsedData.reviews,
          likedFilms: parsedData.likedFilms,
          favoriteFilms: parsedData.favoriteFilms,
          profile: parsedData.profile,
          totalUniqueWatchedFilms: parsedData.totalUniqueWatchedFilms,
        },
      });
    }

    return NextResponse.json({ error: "Unsupported content type. Expected multipart/form-data." }, { status: 400 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to parse Letterboxd archive.";
    console.error("Letterboxd Import Error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
