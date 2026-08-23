import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Get all Dictionary Entries
export const getDictionaryEntries = async (req: Request, res: Response) => {
  try {
    const entries = await prisma.dictionaryEntry.findMany({
      where: { isDeleted: false },
    });
    res.json(entries);
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to fetch dictionary entries', details: error.message });
  }
};

// Create a Dictionary Entry
export const createDictionaryEntry = async (req: Request, res: Response) => {
  try {
    const { copticWord, arabicMeaning, englishMeaning, pronunciation, transliteration, category, tags } = req.body;
    const newEntry = await prisma.dictionaryEntry.create({
      data: {
        copticWord,
        arabicMeaning,
        englishMeaning,
        pronunciation,
        transliteration,
        category,
        tags: tags || [],
      },
    });
    res.status(201).json(newEntry);
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to create dictionary entry', details: error.message });
  }
};

// Get all Media Assets
export const getMediaAssets = async (req: Request, res: Response) => {
  try {
    const assets = await prisma.mediaAsset.findMany({
      where: { isDeleted: false },
    });
    res.json(assets);
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to fetch media assets', details: error.message });
  }
};

// Create a Media Asset
export const createMediaAsset = async (req: Request, res: Response) => {
  try {
    const { type, url, tags } = req.body;
    const newAsset = await prisma.mediaAsset.create({
      data: {
        type,
        url,
        tags: tags || [],
      },
    });
    res.status(201).json(newAsset);
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to create media asset', details: error.message });
  }
};
