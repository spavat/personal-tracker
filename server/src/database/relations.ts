import { defineRelations } from "drizzle-orm";

import * as schema from "./schema.js";

export const relations = defineRelations(schema, (r) => ({
	moneyBank: {
		accounts: r.many.moneyAccount({
			from: r.moneyBank.id,
			to: r.moneyAccount.bankId,
		}),
	},
	moneyAccount: {
		history: r.many.moneyAccountHistory({
			from: r.moneyAccount.id,
			to: r.moneyAccountHistory.accountId,
		}),
		paymentTypes: r.many.moneyPaymentType({
			from: r.moneyAccount.id,
			to: r.moneyPaymentType.accountId,
		}),
	},
	moneyPaymentType: {
		account: r.one.moneyAccount({
			from: r.moneyPaymentType.accountId,
			to: r.moneyAccount.id,
		}),
		transactions: r.many.moneyTransaction({
			from: r.moneyPaymentType.id,
			to: r.moneyTransaction.paymentTypeId,
		}),
	},
	moneyCategory: {
		children: r.many.moneyCategory({
			from: r.moneyCategory.id,
			to: r.moneyCategory.parentId,
			alias: "category_parent",
		}),
		transactions: r.many.moneyTransaction({
			from: r.moneyCategory.id,
			to: r.moneyTransaction.categoryId,
		}),
	},
	moneyTag: {
		children: r.many.moneyTag({
			from: r.moneyTag.id,
			to: r.moneyTag.parentId,
			alias: "tag_parent",
		}),
		transactions: r.many.moneyTransaction({
			from: r.moneyTag.id.through(r.moneyTransactionTag.tagId),
			to: r.moneyTransaction.id.through(r.moneyTransactionTag.transactionId),
		}),
	},
	moneyTransaction: {
		category: r.one.moneyCategory({
			from: r.moneyTransaction.categoryId,
			to: r.moneyCategory.id,
		}),
		paymentType: r.one.moneyPaymentType({
			from: r.moneyTransaction.paymentTypeId,
			to: r.moneyPaymentType.id,
		}),
		children: r.many.moneyTransaction({
			from: r.moneyTransaction.id,
			to: r.moneyTransaction.parentId,
			alias: "transaction_parent",
		}),
		parent: r.one.moneyTransaction({
			from: r.moneyTransaction.parentId,
			to: r.moneyTransaction.id,
			alias: "transaction_parent",
		}),
		tags: r.many.moneyTag({
			from: r.moneyTransaction.id.through(r.moneyTransactionTag.transactionId),
			to: r.moneyTag.id.through(r.moneyTransactionTag.tagId),
		}),
	},
	// the show credits of an entity (the artist pages)
	coreEntity: {
		showRoles: r.many.showRole({
			from: r.coreEntity.id,
			to: r.showRole.entityId,
		}),
		showModelRoles: r.many.showModelRole({
			from: r.coreEntity.id,
			to: r.showModelRole.entityId,
		}),
		showCreatives: r.many.showSpectacleCreative({
			from: r.coreEntity.id,
			to: r.showSpectacleCreative.entityId,
		}),
	},
	showModel: {
		spectacle: r.one.showSpectacle({
			from: r.showModel.spectacleId,
			to: r.showSpectacle.id,
		}),
		roles: r.many.showModelRole(),
	},
	showModelRole: {
		model: r.one.showModel({
			from: r.showModelRole.modelId,
			to: r.showModel.id,
		}),
		entity: r.one.coreEntity({
			from: r.showModelRole.entityId,
			to: r.coreEntity.id,
		}),
	},
	showPlace: {
		spectacles: r.many.showSpectacle({
			from: r.showPlace.id.through(r.showPerformance.placeId),
			to: r.showSpectacle.id.through(r.showPerformance.spectacleId),
		}),
		performance: r.many.showPerformance(),
		formerNames: r.many.showPlaceFormerName(),
	},
	showPlaceFormerName: {
		place: r.one.showPlace({
			from: r.showPlaceFormerName.placeId,
			to: r.showPlace.id,
		}),
	},
	showSpectacle: {
		models: r.many.showModel(),
		mediaLinks: r.many.showSpectacleMedia(),
		creatives: r.many.showSpectacleCreative(),
		performance: r.many.showPerformance(),
		places: r.many.showPlace(),
		work: r.one.showWork({
			from: r.showSpectacle.workId,
			to: r.showWork.id,
		}),
	},
	showPerformance: {
		place: r.one.showPlace({
			from: r.showPerformance.placeId,
			to: r.showPlace.id,
		}),
		spectacle: r.one.showSpectacle({
			from: r.showPerformance.spectacleId,
			to: r.showSpectacle.id,
		}),
		role: r.many.showRole(),
		poster: r.one.showMedia({
			from: r.showPerformance.posterId,
			to: r.showMedia.id,
		}),
	},
	showRole: {
		performance: r.one.showPerformance({
			from: r.showRole.performanceId,
			to: r.showPerformance.id,
		}),
		entity: r.one.coreEntity({
			from: r.showRole.entityId,
			to: r.coreEntity.id,
		}),
	},
	showWork: {
		spectacle: r.many.showSpectacle(),
	},
	showSpectacleCreative: {
		spectacle: r.one.showSpectacle({
			from: r.showSpectacleCreative.spectacleId,
			to: r.showSpectacle.id,
		}),
		entity: r.one.coreEntity({
			from: r.showSpectacleCreative.entityId,
			to: r.coreEntity.id,
			optional: false,
		}),
	},
	showSpectacleMedia: {
		spectacle: r.one.showSpectacle({
			from: r.showSpectacleMedia.spectacleId,
			to: r.showSpectacle.id,
		}),
		media: r.one.showMedia({
			from: r.showSpectacleMedia.mediaId,
			to: r.showMedia.id,
		}),
	},
	bookBook: {
		contributors: r.many.bookBookContributor({
			from: r.bookBook.id,
			to: r.bookBookContributor.bookId,
		}),
		editions: r.many.bookEdition({
			from: r.bookBook.id,
			to: r.bookEdition.bookId,
		}),
		models: r.many.bookModel({
			from: r.bookBook.id,
			to: r.bookModel.bookId,
		}),
		externalIds: r.many.coreExternalId({
			from: r.bookBook.id,
			to: r.coreExternalId.nodeId,
		}),
		// the series the book is directly in
		series: r.many.bookSeriesItem({
			from: r.bookBook.id,
			to: r.bookSeriesItem.bookId,
		}),
	},
	bookBookContributor: {
		book: r.one.bookBook({
			from: r.bookBookContributor.bookId,
			to: r.bookBook.id,
		}),
		entity: r.one.coreEntity({
			from: r.bookBookContributor.entityId,
			to: r.coreEntity.id,
		}),
	},
	bookEdition: {
		book: r.one.bookBook({
			from: r.bookEdition.bookId,
			to: r.bookBook.id,
		}),
		contributors: r.many.bookEditionContributor({
			from: r.bookEdition.id,
			to: r.bookEditionContributor.editionId,
		}),
		publisher: r.one.coreEntity({
			from: r.bookEdition.publisherId,
			to: r.coreEntity.id,
		}),
		model: r.one.bookModel({
			from: r.bookEdition.modelId,
			to: r.bookModel.id,
		}),
		readings: r.many.bookReading({
			from: r.bookEdition.id,
			to: r.bookReading.editionId,
		}),
		externalIds: r.many.coreExternalId({
			from: r.bookEdition.id,
			to: r.coreExternalId.nodeId,
		}),
	},
	bookEditionContributor: {
		edition: r.one.bookEdition({
			from: r.bookEditionContributor.editionId,
			to: r.bookEdition.id,
		}),
		entity: r.one.coreEntity({
			from: r.bookEditionContributor.entityId,
			to: r.coreEntity.id,
		}),
	},
	bookReading: {
		edition: r.one.bookEdition({
			from: r.bookReading.editionId,
			to: r.bookEdition.id,
		}),
		entries: r.many.bookEntry({
			from: r.bookReading.id,
			to: r.bookEntry.readingId,
		}),
	},
	bookSeries: {
		items: r.many.bookSeriesItem({
			from: r.bookSeries.id,
			to: r.bookSeriesItem.seriesId,
		}),
		// the items where it is a sub-series: its parents
		parentItems: r.many.bookSeriesItem({
			from: r.bookSeries.id,
			to: r.bookSeriesItem.childSeriesId,
		}),
	},
	bookSeriesItem: {
		series: r.one.bookSeries({
			from: r.bookSeriesItem.seriesId,
			to: r.bookSeries.id,
		}),
		book: r.one.bookBook({
			from: r.bookSeriesItem.bookId,
			to: r.bookBook.id,
		}),
		childSeries: r.one.bookSeries({
			from: r.bookSeriesItem.childSeriesId,
			to: r.bookSeries.id,
		}),
	},
	broadcastProgram: {
		contributors: r.many.broadcastProgramContributor({
			from: r.broadcastProgram.id,
			to: r.broadcastProgramContributor.programId,
		}),
		seasons: r.many.broadcastSeason({
			from: r.broadcastProgram.id,
			to: r.broadcastSeason.programId,
		}),
		formats: r.many.broadcastFormat({
			from: r.broadcastProgram.id,
			to: r.broadcastFormat.programId,
		}),
		episodes: r.many.broadcastEpisode({
			from: r.broadcastProgram.id,
			to: r.broadcastEpisode.programId,
		}),
	},
	broadcastProgramContributor: {
		program: r.one.broadcastProgram({
			from: r.broadcastProgramContributor.programId,
			to: r.broadcastProgram.id,
		}),
		entity: r.one.coreEntity({
			from: r.broadcastProgramContributor.entityId,
			to: r.coreEntity.id,
		}),
	},
	broadcastEpisode: {
		program: r.one.broadcastProgram({
			from: r.broadcastEpisode.programId,
			to: r.broadcastProgram.id,
		}),
		season: r.one.broadcastSeason({
			from: r.broadcastEpisode.seasonId,
			to: r.broadcastSeason.id,
		}),
		format: r.one.broadcastFormat({
			from: r.broadcastEpisode.formatId,
			to: r.broadcastFormat.id,
		}),
		contributors: r.many.broadcastEpisodeContributor({
			from: r.broadcastEpisode.id,
			to: r.broadcastEpisodeContributor.episodeId,
		}),
		views: r.many.broadcastView({
			from: r.broadcastEpisode.id,
			to: r.broadcastView.episodeId,
		}),
	},
	broadcastEpisodeContributor: {
		episode: r.one.broadcastEpisode({
			from: r.broadcastEpisodeContributor.episodeId,
			to: r.broadcastEpisode.id,
		}),
		entity: r.one.coreEntity({
			from: r.broadcastEpisodeContributor.entityId,
			to: r.coreEntity.id,
		}),
	},
	broadcastView: {
		episode: r.one.broadcastEpisode({
			from: r.broadcastView.episodeId,
			to: r.broadcastEpisode.id,
		}),
	},
	comicWork: {
		contributors: r.many.comicWorkContributor({
			from: r.comicWork.id,
			to: r.comicWorkContributor.workId,
		}),
		publisher: r.one.coreEntity({
			from: r.comicWork.publisherId,
			to: r.coreEntity.id,
		}),
		editions: r.many.comicEdition({
			from: r.comicWork.id,
			to: r.comicEdition.workId,
		}),
		// the series the work is directly in
		series: r.many.comicSeriesItem({
			from: r.comicWork.id,
			to: r.comicSeriesItem.workId,
		}),
	},
	comicWorkContributor: {
		work: r.one.comicWork({
			from: r.comicWorkContributor.workId,
			to: r.comicWork.id,
		}),
		entity: r.one.coreEntity({
			from: r.comicWorkContributor.entityId,
			to: r.coreEntity.id,
		}),
	},
	comicEdition: {
		work: r.one.comicWork({
			from: r.comicEdition.workId,
			to: r.comicWork.id,
		}),
		contributors: r.many.comicEditionContributor({
			from: r.comicEdition.id,
			to: r.comicEditionContributor.editionId,
		}),
		publisher: r.one.coreEntity({
			from: r.comicEdition.publisherId,
			to: r.coreEntity.id,
		}),
		readings: r.many.comicReading({
			from: r.comicEdition.id,
			to: r.comicReading.editionId,
		}),
	},
	comicEditionContributor: {
		edition: r.one.comicEdition({
			from: r.comicEditionContributor.editionId,
			to: r.comicEdition.id,
		}),
		entity: r.one.coreEntity({
			from: r.comicEditionContributor.entityId,
			to: r.coreEntity.id,
		}),
	},
	comicReading: {
		edition: r.one.comicEdition({
			from: r.comicReading.editionId,
			to: r.comicEdition.id,
		}),
	},
	comicSeries: {
		items: r.many.comicSeriesItem({
			from: r.comicSeries.id,
			to: r.comicSeriesItem.seriesId,
		}),
		parentItems: r.many.comicSeriesItem({
			from: r.comicSeries.id,
			to: r.comicSeriesItem.childSeriesId,
		}),
	},
	comicSeriesItem: {
		series: r.one.comicSeries({
			from: r.comicSeriesItem.seriesId,
			to: r.comicSeries.id,
		}),
		work: r.one.comicWork({
			from: r.comicSeriesItem.workId,
			to: r.comicWork.id,
		}),
		childSeries: r.one.comicSeries({
			from: r.comicSeriesItem.childSeriesId,
			to: r.comicSeries.id,
		}),
	},
	musicGenre: {
		parent: r.one.musicGenre({
			from: r.musicGenre.parentId,
			to: r.musicGenre.id,
			alias: "genre_parent",
		}),
		children: r.many.musicGenre({
			from: r.musicGenre.id,
			to: r.musicGenre.parentId,
			alias: "genre_parent",
		}),
	},
	musicAlbum: {
		genre: r.one.musicGenre({
			from: r.musicAlbum.genreId,
			to: r.musicGenre.id,
		}),
		artists: r.many.musicAlbumArtist({
			from: r.musicAlbum.id,
			to: r.musicAlbumArtist.albumId,
		}),
		listenings: r.many.musicListening({
			from: r.musicAlbum.id,
			to: r.musicListening.albumId,
		}),
	},
	musicAlbumArtist: {
		album: r.one.musicAlbum({
			from: r.musicAlbumArtist.albumId,
			to: r.musicAlbum.id,
		}),
		entity: r.one.coreEntity({
			from: r.musicAlbumArtist.entityId,
			to: r.coreEntity.id,
		}),
	},
	musicListening: {
		album: r.one.musicAlbum({
			from: r.musicListening.albumId,
			to: r.musicAlbum.id,
		}),
	},
	gameGame: {
		contributors: r.many.gameGameContributor({
			from: r.gameGame.id,
			to: r.gameGameContributor.gameId,
		}),
		plays: r.many.gamePlay({
			from: r.gameGame.id,
			to: r.gamePlay.gameId,
		}),
		externalIds: r.many.coreExternalId({
			from: r.gameGame.id,
			to: r.coreExternalId.nodeId,
		}),
	},
	gameGameContributor: {
		game: r.one.gameGame({
			from: r.gameGameContributor.gameId,
			to: r.gameGame.id,
		}),
		entity: r.one.coreEntity({
			from: r.gameGameContributor.entityId,
			to: r.coreEntity.id,
		}),
	},
	gamePlay: {
		game: r.one.gameGame({
			from: r.gamePlay.gameId,
			to: r.gameGame.id,
		}),
	},
}));
