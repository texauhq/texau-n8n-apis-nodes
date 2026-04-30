import type { IDataObject, INodePropertyOptions } from 'n8n-workflow';

import type { TexAuFieldDefinition, TexAuNodeDefinition, TexAuOperationDefinition } from './types';

const yesNoOptions = (items: string[]): INodePropertyOptions[] =>
	items.map((value) => ({
		name: value,
		value,
	}));

const stringField = (
	name: string,
	displayName: string,
	location: 'body' | 'query' | 'path',
	description: string,
	defaultValue = '',
	required = false,
): TexAuFieldDefinition => ({
	name,
	displayName,
	type: 'string',
	location,
	description,
	default: defaultValue,
	required,
});

const textAreaField = (
	name: string,
	displayName: string,
	location: 'body' | 'query' | 'path',
	description: string,
	defaultValue = '',
	rows = 3,
): TexAuFieldDefinition => ({
	...stringField(name, displayName, location, description, defaultValue),
	typeOptions: {
		rows,
	},
});

const numberField = (
	name: string,
	displayName: string,
	location: 'body' | 'query' | 'path',
	description: string,
	defaultValue: number,
	required = false,
): TexAuFieldDefinition => ({
	name,
	displayName,
	type: 'number',
	location,
	description,
	default: defaultValue,
	required,
});

const booleanField = (
	name: string,
	displayName: string,
	location: 'body' | 'query' | 'path',
	description: string,
	defaultValue: boolean,
): TexAuFieldDefinition => ({
	name,
	displayName,
	type: 'booleanOptions',
	location,
	description,
	options: [
		{ name: 'True', value: 'true' },
		{ name: 'False', value: 'false' },
	],
	default: String(defaultValue),
	alwaysSend: true,
});

const optionsField = (
	name: string,
	displayName: string,
	location: 'body' | 'query' | 'path',
	description: string,
	options: INodePropertyOptions[],
	defaultValue = '',
	required = false,
): TexAuFieldDefinition => ({
	name,
	displayName,
	type: 'options',
	location,
	description,
	options,
	default: defaultValue,
	required,
});

const jsonField = (
	name: string,
	displayName: string,
	location: 'body' | 'query' | 'path',
	description: string,
	defaultValue = '',
	required = false,
): TexAuFieldDefinition => ({
	name,
	displayName,
	type: 'json',
	location,
	description,
	default: defaultValue,
	required,
	rows: 6,
});

function validateProfileSearch(values: IDataObject) {
	const allowed = [
		'search',
		'firstName',
		'lastName',
		'title',
		'currentCompany',
		'pastCompany',
		'school',
		'location',
		'geoId',
		'industryId',
		'keywordsCompany',
		'keywordsSchool',
		'followerOf',
	];
	const hasValue = allowed.some((fieldName) => {
		const value = values[fieldName];
		return typeof value === 'string' ? value.trim() !== '' : value !== undefined;
	});

	if (!hasValue) {
		throw new Error('Provide at least one profile search filter.');
	}
}

function parseDelimitedList(value: unknown): string[] | undefined {
	if (typeof value !== 'string') {
		return undefined;
	}

	const items = value
		.split(/[\n,]+/)
		.map((entry) => entry.trim())
		.filter((entry) => entry !== '');

	return items.length > 0 ? items : undefined;
}

function parseOptionalInteger(value: unknown): number | undefined {
	if (typeof value === 'number' && Number.isFinite(value)) {
		return value;
	}

	if (typeof value !== 'string') {
		return undefined;
	}

	const trimmed = value.trim();
	if (trimmed === '') {
		return undefined;
	}

	const parsed = Number.parseInt(trimmed, 10);
	if (Number.isNaN(parsed)) {
		throw new Error(`Expected a whole number but received "${value}".`);
	}

	return parsed;
}

function asDataObject(value: unknown): IDataObject {
	if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
		return value as IDataObject;
	}

	return {};
}

function buildPeopleSearchBody(values: IDataObject): IDataObject {
	const advancedAccount = asDataObject(values.account);
	const advancedContact = asDataObject(values.contact);

	const account: IDataObject = {
		...advancedAccount,
	};
	const contact: IDataObject = {
		...advancedContact,
	};

	const accountLinkedin = parseDelimitedList(values.accountLinkedin);
	if (accountLinkedin !== undefined) {
		account.linkedin = accountLinkedin;
	}

	const accountDomain = parseDelimitedList(values.accountDomain);
	if (accountDomain !== undefined) {
		account.domain = accountDomain;
	}

	const accountIndustry = parseDelimitedList(values.accountIndustry);
	if (accountIndustry !== undefined) {
		account.industry = accountIndustry;
	}

	const employeeSizeStart = parseOptionalInteger(values.accountEmployeeSizeStart);
	const employeeSizeEnd = parseOptionalInteger(values.accountEmployeeSizeEnd);
	if (employeeSizeStart !== undefined || employeeSizeEnd !== undefined) {
		account.employeeSize = {
			...asDataObject(account.employeeSize),
			...(employeeSizeStart !== undefined ? { start: employeeSizeStart } : {}),
			...(employeeSizeEnd !== undefined ? { end: employeeSizeEnd } : {}),
		};
	}

	const contactJobTitle = parseDelimitedList(values.contactJobTitle);
	if (contactJobTitle !== undefined) {
		contact.jobTitle = contactJobTitle;
	}

	const contactLocation = parseDelimitedList(values.contactLocation);
	if (contactLocation !== undefined) {
		contact.location = contactLocation;
	}

	const body: IDataObject = {
		page: values.page,
		size: values.size,
	};

	if (Object.keys(account).length > 0) {
		body.account = account;
	}

	if (Object.keys(contact).length > 0) {
		body.contact = contact;
	}

	return body;
}

const systemOperations: TexAuOperationDefinition[] = [
	{
		value: 'getHealth',
		name: 'Get Health',
		description: 'Health Check',
		method: 'GET',
		path: '/health',
		auth: 'none',
		fields: [],
	},
	{
		value: 'getUsage',
		name: 'Get Usage',
		description: 'Check credit usage for the current or provided month',
		method: 'GET',
		path: '/usage',
		auth: 'apiKey',
		fields: [stringField('month', 'Month', 'query', 'Month in YYYY-MM format', '')],
	},
	{
		value: 'getMyEndpoints',
		name: 'Get My Endpoints',
		description: 'List the endpoints available for this API key',
		method: 'GET',
		path: '/my-endpoints',
		auth: 'apiKey',
		fields: [],
	},
];

const enrichmentOperations: TexAuOperationDefinition[] = [
	{
		value: 'enrichProfile',
		name: 'Enrich Profile',
		description: 'Enrich a LinkedIn person profile URL',
		method: 'POST',
		path: '/enrich_profile',
		auth: 'apiKey',
		fields: [
			stringField('url', 'URL', 'body', 'LinkedIn profile URL', '', true),
			booleanField('useCache', 'Use Cache', 'body', 'Use cached data when available', true),
		],
	},
	{
		value: 'enrichCompany',
		name: 'Enrich Company',
		description: 'Enrich a LinkedIn company URL',
		method: 'POST',
		path: '/enrich_company',
		auth: 'apiKey',
		fields: [
			stringField('url', 'URL', 'body', 'LinkedIn company URL', '', true),
			booleanField('useCache', 'Use Cache', 'body', 'Use cached data when available', true),
		],
	},
	{
		value: 'enrichProfilesBulk',
		name: 'Enrich Profiles Bulk',
		description: 'Bulk enrich LinkedIn profiles by URN',
		method: 'POST',
		path: '/enrich_profiles_bulk',
		auth: 'apiKey',
		fields: [
			jsonField(
				'urns',
				'URNs JSON',
				'body',
				'JSON array of LinkedIn profile URNs, for example ["ACoAA..."]',
				'[]',
				true,
			),
		],
	},
	{
		value: 'enrichCompaniesBulk',
		name: 'Enrich Companies Bulk',
		description: 'Bulk enrich LinkedIn companies by company ID',
		method: 'POST',
		path: '/enrich_companies_bulk',
		auth: 'apiKey',
		fields: [
			jsonField(
				'urns',
				'URNs JSON',
				'body',
				'JSON array of LinkedIn company IDs, for example ["1586", "1035"]',
				'[]',
				true,
			),
		],
	},
];

const searchOperations: TexAuOperationDefinition[] = [
	{
		value: 'peopleSearch',
		name: 'People Search',
		description: 'Search LinkedIn profiles with optional account and contact filters',
		method: 'POST',
		path: '/people_search',
		auth: 'apiKey',
		fields: [
			numberField('page', 'Page', 'body', 'Zero-based page number', 0, true),
			numberField('size', 'Size', 'body', 'Results per page', 10, true),
			textAreaField(
				'accountLinkedin',
				'Account LinkedIn URLs',
				'body',
				'Optional LinkedIn company URLs. Enter one per line or comma-separated.',
			),
			textAreaField(
				'accountDomain',
				'Account Domains',
				'body',
				'Optional company domains. Enter one per line or comma-separated.',
			),
			textAreaField(
				'accountIndustry',
				'Account Industries',
				'body',
				'Optional industry labels. Enter one per line or comma-separated.',
			),
			stringField(
				'accountEmployeeSizeStart',
				'Account Employee Size Start',
				'body',
				'Optional minimum employee count.',
			),
			stringField(
				'accountEmployeeSizeEnd',
				'Account Employee Size End',
				'body',
				'Optional maximum employee count.',
			),
			textAreaField(
				'contactJobTitle',
				'Contact Job Titles',
				'body',
				'Optional job titles. Enter one per line or comma-separated.',
			),
			textAreaField(
				'contactLocation',
				'Contact Locations',
				'body',
				'Optional location labels. Enter one per line or comma-separated.',
			),
		],
		buildBody: buildPeopleSearchBody,
	},
	{
		value: 'postKeywordSearch',
		name: 'Post Keyword Search',
		description: 'Search LinkedIn posts by keyword',
		method: 'POST',
		path: '/post_keyword_search',
		auth: 'apiKey',
		fields: [
			stringField('keyword', 'Keyword', 'body', 'Search keyword', '', true),
			optionsField('sort', 'Sort', 'body', 'Sort order', yesNoOptions(['RELEVANCE', 'DATE_POSTED']), 'RELEVANCE'),
			optionsField(
				'datePosted',
				'Date Posted',
				'body',
				'Date filter',
				yesNoOptions(['PAST_24_HOURS', 'PAST_WEEK', 'PAST_MONTH']),
				'PAST_24_HOURS',
			),
			optionsField(
				'contentType',
				'Content Type',
				'body',
				'Optional content type filter',
				[
					{ name: 'Any', value: '' },
					...yesNoOptions(['VIDEO', 'IMAGE', 'JOB', 'LIVE_VIDEO', 'DOCUMENT', 'COLLABORATIVE_ARTICLE']),
				],
				'',
			),
			textAreaField(
				'fromPerson',
				'From Person URNs',
				'body',
				'Optional person entity URNs. Enter one per line or comma-separated.',
			),
			textAreaField(
				'fromCompany',
				'From Company URNs',
				'body',
				'Optional company entity URNs. Enter one per line or comma-separated.',
			),
			textAreaField(
				'authorIndustry',
				'Author Industries',
				'body',
				'Optional author industries. Enter one per line or comma-separated.',
			),
			textAreaField(
				'authorKeyword',
				'Author Keywords',
				'body',
				'Optional author job title filters. Enter one per line or comma-separated.',
			),
			numberField('page', 'Page', 'body', 'Zero-based page number', 0),
			numberField('size', 'Size', 'body', 'Results per page', 10),
		],
		buildBody: (values) => {
			const body: IDataObject = {
				keyword: values.keyword,
				sort: values.sort,
				datePosted: values.datePosted,
				contentType: values.contentType,
				page: values.page,
				size: values.size,
			};

			const fromPerson = parseDelimitedList(values.fromPerson);
			if (fromPerson !== undefined) {
				body.fromPerson = fromPerson;
			}

			const fromCompany = parseDelimitedList(values.fromCompany);
			if (fromCompany !== undefined) {
				body.fromCompany = fromCompany;
			}

			const authorIndustry = parseDelimitedList(values.authorIndustry);
			if (authorIndustry !== undefined) {
				body.authorIndustry = authorIndustry;
			}

			const authorKeyword = parseDelimitedList(values.authorKeyword);
			if (authorKeyword !== undefined) {
				body.authorKeyword = authorKeyword;
			}

			return body;
		},
	},
	{
		value: 'linkedinProfileSearch',
		name: 'LinkedIn Profile Search',
		description: 'GET-based LinkedIn profile search',
		method: 'GET',
		path: '/profile_search',
		auth: 'apiKey',
		fields: [
			stringField('search', 'Search', 'query', 'Fuzzy profile name search'),
			stringField('firstName', 'First Name', 'query', 'Strict first name filter'),
			stringField('lastName', 'Last Name', 'query', 'Strict last name filter'),
			stringField('title', 'Title', 'query', 'Job title filter'),
			stringField('currentCompany', 'Current Company', 'query', 'Company ID or LinkedIn URL'),
			stringField('pastCompany', 'Past Company', 'query', 'Past company ID or LinkedIn URL'),
			stringField('school', 'School', 'query', 'School ID or LinkedIn URL'),
			stringField('location', 'Location', 'query', 'Location text'),
			stringField('geoId', 'Geo ID', 'query', 'LinkedIn geo ID'),
			stringField('industryId', 'Industry ID', 'query', 'Comma-separated LinkedIn industry IDs'),
			stringField('keywordsCompany', 'Company Keywords', 'query', 'Keyword filter on company name'),
			stringField('keywordsSchool', 'School Keywords', 'query', 'Keyword filter on school name'),
			stringField('followerOf', 'Follower Of', 'query', 'Profile URL or ID, comma-separated for multiple'),
			numberField('page', 'Page', 'query', 'One-based page number', 1),
		],
		validate: validateProfileSearch,
	},
	{
		value: 'searchBing',
		name: 'Search Bing',
		description: 'Run a Bing search',
		method: 'POST',
		path: '/search_bing',
		auth: 'apiKey',
		fields: [
			stringField('query', 'Query', 'body', 'Search query', '', true),
			numberField('num_results', 'Number of Results', 'body', 'Number of results to return', 10),
			numberField('page', 'Page', 'body', 'Page number', 1),
			booleanField('cache', 'Use Cache', 'body', 'Use cached results when available', true),
		],
	},
	{
		value: 'searchGoogleTrends',
		name: 'Search Google Trends',
		description: 'Get Google Trends data for a keyword',
		method: 'POST',
		path: '/search_google_trends',
		auth: 'apiKey',
		fields: [
			stringField('keyword', 'Keyword', 'body', 'Keyword to analyze', '', true),
			stringField('geo', 'Geo', 'body', 'Region code such as US or GB'),
			stringField('timeframe', 'Timeframe', 'body', 'Time range such as today 12-m'),
			booleanField('cache', 'Use Cache', 'body', 'Use cached results when available', true),
		],
	},
];

const postsOperations: TexAuOperationDefinition[] = [
	{
		value: 'postDetails',
		name: 'Post Details',
		description: 'Fetch LinkedIn post details by URL or URN',
		method: 'POST',
		path: '/post_details',
		auth: 'apiKey',
		fields: [
			stringField('url', 'URL', 'body', 'LinkedIn post URL'),
			stringField('urn', 'URN', 'body', 'LinkedIn post URN'),
			booleanField('comments', 'Include Comments', 'body', 'Include comments in the response', true),
			booleanField('reactions', 'Include Reactions', 'body', 'Include reactions in the response', true),
		],
		validate(values) {
			if (!values.url && !values.urn) {
				throw new Error('Provide either a LinkedIn post URL or a LinkedIn post URN.');
			}
		},
	},
];

const activitiesOperations: TexAuOperationDefinition[] = [
	{
		value: 'profileActivities',
		name: 'Profile Activities',
		description: 'Fetch recent LinkedIn profile activities',
		method: 'POST',
		path: '/profile_activities',
		auth: 'apiKey',
		fields: [
			stringField('urn', 'URN', 'body', 'LinkedIn profile entity URN', '', true),
			optionsField('type', 'Type', 'body', 'Type of activities to return', yesNoOptions(['POST', 'COMMENT', 'REACTION']), 'POST'),
			stringField('paginationToken', 'Pagination Token', 'body', 'Token from a previous response'),
			numberField('size', 'Size', 'body', 'Number of items per page', 10),
			booleanField('useCache', 'Use Cache', 'body', 'Use cached data when available', true),
		],
	},
];

const linkedInOperations: TexAuOperationDefinition[] = [
	{
		value: 'linkedinGeoIdSearch',
		name: 'Geo ID Search',
		description: 'Search LinkedIn geo IDs by location name',
		method: 'GET',
		path: '/geo_id_search',
		auth: 'apiKey',
		fields: [stringField('search', 'Search', 'query', 'Location name to search', '', true)],
	},
	{
		value: 'linkedinAdSearch',
		name: 'Ad Search',
		description: 'Search LinkedIn ad library',
		method: 'GET',
		path: '/ad_search',
		auth: 'apiKey',
		fields: [
			stringField('searchUrl', 'Search URL', 'query', 'Full LinkedIn Ad Library search URL'),
			stringField('keyword', 'Keyword', 'query', 'Search keyword'),
			stringField('accountOwner', 'Account Owner', 'query', 'Company or advertiser name'),
			stringField('countries', 'Countries', 'query', 'Comma-separated country codes or ALL'),
			optionsField(
				'dateOption',
				'Date Option',
				'query',
				'Date filter preset',
				[
					{ name: 'None', value: '' },
					...yesNoOptions(['last-30-days', 'current-month', 'current-year', 'last-year', 'custom-date-range']),
				],
				'',
			),
			stringField('startdate', 'Start Date', 'query', 'Custom range start date in YYYY-MM-DD'),
			stringField('enddate', 'End Date', 'query', 'Custom range end date in YYYY-MM-DD'),
			stringField('paginationToken', 'Pagination Token', 'query', 'Pagination token from previous response'),
		],
	},
	{
		value: 'linkedinAdDetails',
		name: 'Ad Details',
		description: 'Get details for a single LinkedIn ad',
		method: 'GET',
		path: '/ad_details',
		auth: 'apiKey',
		fields: [stringField('url', 'URL', 'query', 'LinkedIn Ad Library detail URL', '', true)],
	},
	{
		value: 'linkedinLeadSearch',
		name: 'Lead Search',
		description: 'Advanced LinkedIn lead search',
		method: 'POST',
		path: '/lead_search',
		auth: 'apiKey',
		fields: [
			stringField('search', 'Search', 'body', 'Keyword search across profiles'),
			textAreaField(
				'currentJobTitles',
				'Current Job Titles',
				'body',
				'Optional current job titles. Enter one per line or comma-separated.',
			),
			textAreaField(
				'pastJobTitles',
				'Past Job Titles',
				'body',
				'Optional past job titles. Enter one per line or comma-separated.',
			),
			textAreaField(
				'currentCompanies',
				'Current Companies',
				'body',
				'Optional current company names or LinkedIn URLs. Enter one per line or comma-separated.',
			),
			textAreaField(
				'pastCompanies',
				'Past Companies',
				'body',
				'Optional past company names or LinkedIn URLs. Enter one per line or comma-separated.',
			),
			textAreaField(
				'seniority',
				'Seniority',
				'body',
				'Optional seniority labels. Enter one per line or comma-separated.',
			),
			textAreaField(
				'industries',
				'Industries',
				'body',
				'Optional industry labels. Enter one per line or comma-separated.',
			),
			textAreaField(
				'functions',
				'Functions',
				'body',
				'Optional job functions. Enter one per line or comma-separated.',
			),
			textAreaField(
				'companySize',
				'Company Size',
				'body',
				'Optional company size ranges. Enter one per line or comma-separated.',
			),
			textAreaField(
				'geoIds',
				'Geo IDs',
				'body',
				'Optional location names or LinkedIn geo IDs. Enter one per line or comma-separated.',
			),
			textAreaField(
				'locations',
				'Locations',
				'body',
				'Optional location text strings. Enter one per line or comma-separated.',
			),
			textAreaField(
				'companyHeadquarterLocations',
				'Company HQ Locations',
				'body',
				'Optional company HQ location strings. Enter one per line or comma-separated.',
			),
			textAreaField(
				'firstNames',
				'First Names',
				'body',
				'Optional first names. Enter one per line or comma-separated.',
			),
			textAreaField(
				'lastNames',
				'Last Names',
				'body',
				'Optional last names. Enter one per line or comma-separated.',
			),
			textAreaField(
				'schools',
				'Schools',
				'body',
				'Optional schools. Enter one per line or comma-separated.',
			),
			textAreaField(
				'yearsOfExperience',
				'Years of Experience',
				'body',
				'Optional experience ranges. Enter one per line or comma-separated.',
			),
			textAreaField(
				'yearsAtCurrentCompany',
				'Years at Current Company',
				'body',
				'Optional tenure ranges. Enter one per line or comma-separated.',
			),
			textAreaField(
				'profileLanguages',
				'Profile Languages',
				'body',
				'Optional language labels. Enter one per line or comma-separated.',
			),
			booleanField(
				'recentlyChangedJobs',
				'Recently Changed Jobs',
				'body',
				'Filter to profiles that recently changed jobs',
				false,
			),
			stringField('salesNavUrl', 'Sales Navigator URL', 'body', 'Sales Navigator search URL'),
			stringField('sessionId', 'Session ID', 'body', 'Session ID from a previous response'),
			numberField('page', 'Page', 'body', 'One-based page number', 1),
			jsonField('exclude', 'Exclude JSON', 'body', 'JSON object with exclusion filters'),
		],
		buildBody: (values) => {
			const body: IDataObject = {
				search: values.search,
				recentlyChangedJobs: values.recentlyChangedJobs,
				salesNavUrl: values.salesNavUrl,
				sessionId: values.sessionId,
				page: values.page,
				exclude: values.exclude,
			};

			const arrayFields = [
				'currentJobTitles',
				'pastJobTitles',
				'currentCompanies',
				'pastCompanies',
				'seniority',
				'industries',
				'functions',
				'companySize',
				'geoIds',
				'locations',
				'companyHeadquarterLocations',
				'firstNames',
				'lastNames',
				'schools',
				'yearsOfExperience',
				'yearsAtCurrentCompany',
				'profileLanguages',
			] as const;

			for (const fieldName of arrayFields) {
				const parsed = parseDelimitedList(values[fieldName]);
				if (parsed !== undefined) {
					body[fieldName] = parsed;
				}
			}

			return body;
		},
	},
	{
		value: 'linkedinReferenceData',
		name: 'Reference Data',
		description: 'Fetch valid filter labels for lead search',
		method: 'GET',
		path: '/search_reference_data',
		auth: 'apiKey',
		fields: [],
	},
];

const emailOperations: TexAuOperationDefinition[] = [
	{
		value: 'emailFinding',
		name: 'Email Finding',
		description: 'Submit an email finding job',
		method: 'POST',
		path: '/email_finding',
		auth: 'apiKey',
		fields: [
			stringField('webhook', 'Webhook', 'body', 'Webhook URL where results will be delivered', '', true),
			stringField('refId', 'Reference ID', 'body', 'Your unique reference ID for this person'),
			stringField('firstname', 'First Name', 'body', 'First name for the person'),
			stringField('lastname', 'Last Name', 'body', 'Last name for the person'),
			stringField('domain', 'Domain', 'body', 'Company domain', '', true),
		],
		validate: (values) => {
			const firstname = typeof values.firstname === 'string' ? values.firstname.trim() : '';
			const lastname = typeof values.lastname === 'string' ? values.lastname.trim() : '';

			if (firstname === '' && lastname === '') {
				throw new Error('Provide at least a first name or a last name.');
			}
		},
		buildBody: (values) => {
			const person: IDataObject = {
				domain: values.domain,
			};

			if (values.refId !== undefined) {
				person.refId = values.refId;
			}

			if (values.firstname !== undefined) {
				person.firstname = values.firstname;
			}

			if (values.lastname !== undefined) {
				person.lastname = values.lastname;
			}

			return {
				webhook: values.webhook,
				data: [person],
			};
		},
	},
	{
		value: 'emailFindingInquiry',
		name: 'Email Finding Inquiry',
		description: 'Fetch results for an email finding job',
		method: 'GET',
		path: '/email_finding_inquiry/{id}',
		auth: 'apiKey',
		fields: [stringField('id', 'Job ID', 'path', 'Email finding job ID', '', true)],
	},
	{
		value: 'emailVerification',
		name: 'Email Verification',
		description: 'Submit an email verification job',
		method: 'POST',
		path: '/email_verification',
		auth: 'apiKey',
		fields: [
			stringField('webhook', 'Webhook', 'body', 'Webhook URL where results will be delivered', '', true),
			stringField('refId', 'Reference ID', 'body', 'Your unique reference ID for this email'),
			stringField('email', 'Email', 'body', 'Email address to verify', '', true),
		],
		buildBody: (values) => {
			const record: IDataObject = {
				email: values.email,
			};

			if (values.refId !== undefined) {
				record.refId = values.refId;
			}

			return {
				webhook: values.webhook,
				data: [record],
			};
		},
	},
	{
		value: 'emailVerificationInquiry',
		name: 'Email Verification Inquiry',
		description: 'Fetch results for an email verification job',
		method: 'GET',
		path: '/email_verification_inquiry/{id}',
		auth: 'apiKey',
		fields: [stringField('id', 'Job ID', 'path', 'Email verification job ID', '', true)],
	},
];

const webScrapingOperations: TexAuOperationDefinition[] = [
	{
		value: 'webMetaTags',
		name: 'Web Meta Tags',
		description: 'Extract meta tags from a URL',
		method: 'POST',
		path: '/web_meta_tags',
		auth: 'apiKey',
		fields: [
			stringField('url', 'URL', 'body', 'URL to analyze', '', true),
			booleanField('cache', 'Use Cache', 'body', 'Use cached data when available', true),
		],
	},
	{
		value: 'webJsonLd',
		name: 'Web JSON-LD',
		description: 'Extract JSON-LD data from a URL',
		method: 'POST',
		path: '/web_json_ld',
		auth: 'apiKey',
		fields: [
			stringField('url', 'URL', 'body', 'URL to analyze', '', true),
			booleanField('cache', 'Use Cache', 'body', 'Use cached data when available', true),
		],
	},
	{
		value: 'webPixels',
		name: 'Web Pixels',
		description: 'Detect tracking pixels on a page',
		method: 'POST',
		path: '/web_pixels',
		auth: 'apiKey',
		fields: [
			stringField('url', 'URL', 'body', 'URL to analyze', '', true),
			booleanField('cache', 'Use Cache', 'body', 'Use cached data when available', true),
		],
	},
	{
		value: 'webScrape',
		name: 'Web Scrape',
		description: 'Scrape a full page',
		method: 'POST',
		path: '/web_scrape',
		auth: 'apiKey',
		fields: [
			stringField('url', 'URL', 'body', 'URL to scrape', '', true),
			textAreaField(
				'formats',
				'Formats',
				'body',
				'Optional output formats. Enter comma-separated or one per line. Supported formats: html, markdown, links.',
				'',
				2,
			),
			booleanField('cache', 'Use Cache', 'body', 'Use cached data when available', true),
		],
		buildBody: (values) => {
			const body: IDataObject = {
				url: values.url,
				cache: values.cache,
			};

			const formats = parseDelimitedList(values.formats);
			if (formats !== undefined) {
				body.formats = formats;
			}

			return body;
		},
	},
	{
		value: 'webSocialLinks',
		name: 'Web Social Links',
		description: 'Extract social media links from a URL',
		method: 'POST',
		path: '/web_social_links',
		auth: 'apiKey',
		fields: [
			stringField('url', 'URL', 'body', 'URL to analyze', '', true),
			booleanField('cache', 'Use Cache', 'body', 'Use cached data when available', true),
		],
	},
	{
		value: 'webTechStack',
		name: 'Web Tech Stack',
		description: 'Detect technologies used on a website',
		method: 'POST',
		path: '/web_tech_stack',
		auth: 'apiKey',
		fields: [
			stringField('url', 'URL', 'body', 'URL to analyze', '', true),
			booleanField('cache', 'Use Cache', 'body', 'Use cached data when available', true),
		],
	},
	{
		value: 'webEmails',
		name: 'Web Emails',
		description: 'Extract email addresses from a website',
		method: 'POST',
		path: '/web_emails',
		auth: 'apiKey',
		fields: [
			stringField('url', 'URL', 'body', 'URL to crawl', '', true),
			numberField('max_pages', 'Max Pages', 'body', 'Maximum number of pages to crawl', 10),
			booleanField('cache', 'Use Cache', 'body', 'Use cached data when available', true),
		],
	},
	{
		value: 'webSitemap',
		name: 'Web Sitemap',
		description: 'Extract sitemap URLs from a website',
		method: 'POST',
		path: '/web_sitemap',
		auth: 'apiKey',
		fields: [
			stringField('url', 'URL', 'body', 'Website URL', '', true),
			numberField('max_urls', 'Max URLs', 'body', 'Maximum number of URLs to return', 1000),
			booleanField('cache', 'Use Cache', 'body', 'Use cached data when available', true),
		],
	},
	{
		value: 'websiteIntelligence',
		name: 'Website Intelligence',
		description: 'Run the flagship website intelligence workflow',
		method: 'POST',
		path: '/website_intelligence',
		auth: 'apiKey',
		fields: [
			stringField('url', 'URL', 'body', 'URL to analyze', '', true),
			booleanField('cache', 'Use Cache', 'body', 'Use cached data when available', true),
		],
		buildBody: (values) => {
			const body: IDataObject = {
				url: values.url,
				cache: values.cache,
			};

			return body;
		},
	},
];

const directoryOperations: TexAuOperationDefinition[] = [
	{
		value: 'directoryYellowpages',
		name: 'Yellow Pages Search',
		description: 'Search businesses on Yellow Pages',
		method: 'POST',
		path: '/directory_yellowpages',
		auth: 'apiKey',
		fields: [
			stringField('query', 'Query', 'body', 'Business type or name to search', '', true),
			stringField('location', 'Location', 'body', 'City, state, or zip code', '', true),
			numberField('page', 'Page', 'body', 'Page number', 1),
			numberField('max_pages', 'Max Pages', 'body', 'Maximum number of pages to scrape', 1),
			booleanField('cache', 'Use Cache', 'body', 'Use cached data when available', true),
		],
	},
];

const youtubeOperations: TexAuOperationDefinition[] = [
	{
		value: 'youtubeSearch',
		name: 'YouTube Search',
		description: 'Search YouTube videos',
		method: 'POST',
		path: '/youtube_search',
		auth: 'apiKey',
		fields: [
			stringField('query', 'Query', 'body', 'Search query', '', true),
			numberField('max_results', 'Max Results', 'body', 'Maximum number of results to return', 10),
			booleanField('cache', 'Use Cache', 'body', 'Use cached data when available', true),
		],
	},
	{
		value: 'youtubeVideo',
		name: 'YouTube Video',
		description: 'Get details for a YouTube video',
		method: 'POST',
		path: '/youtube_video',
		auth: 'apiKey',
		fields: [
			stringField('url', 'URL', 'body', 'YouTube video URL', '', true),
			booleanField('include_captions', 'Include Captions', 'body', 'Include captions in the response', false),
			booleanField('cache', 'Use Cache', 'body', 'Use cached data when available', true),
		],
	},
	{
		value: 'youtubeChannel',
		name: 'YouTube Channel',
		description: 'Get details for a YouTube channel',
		method: 'POST',
		path: '/youtube_channel',
		auth: 'apiKey',
		fields: [
			stringField('url', 'URL', 'body', 'YouTube channel URL', '', true),
			booleanField('cache', 'Use Cache', 'body', 'Use cached data when available', true),
		],
	},
	{
		value: 'youtubeChannelVideos',
		name: 'YouTube Channel Videos',
		description: 'List videos for a YouTube channel',
		method: 'POST',
		path: '/youtube_channel_videos',
		auth: 'apiKey',
		fields: [
			stringField('url', 'URL', 'body', 'YouTube channel URL', '', true),
			numberField('max_results', 'Max Results', 'body', 'Maximum number of videos to return', 30),
			booleanField('cache', 'Use Cache', 'body', 'Use cached data when available', true),
		],
	},
];

const socialOperations: TexAuOperationDefinition[] = [
	{
		value: 'slackChannelMembers',
		name: 'Slack Channel Members',
		description: 'Extract Slack channel members',
		method: 'POST',
		path: '/slack_channel_members',
		auth: 'apiKey',
		fields: [
			stringField('workspace', 'Workspace', 'body', 'Slack workspace subdomain', '', true),
			stringField('channel_id', 'Channel ID', 'body', 'Slack channel ID', '', true),
			stringField('cookie', 'Cookie', 'body', 'Slack d= cookie value', '', true),
			stringField('token', 'Token', 'body', 'Slack xoxc token', '', true),
			numberField('max_members', 'Max Members', 'body', 'Maximum number of members to return', 100),
			booleanField('cache', 'Use Cache', 'body', 'Use cached data when available', true),
		],
	},
];

export const texauNodeDefinitions: TexAuNodeDefinition[] = [
	{
		displayName: 'TexAu System',
		name: 'texAuSystem',
		description: 'TexAu system and usage endpoints',
		resourceName: 'System',
		resourceValue: 'system',
		operations: systemOperations,
	},
	{
		displayName: 'TexAu Enrichment',
		name: 'texAuEnrichment',
		description: 'TexAu enrichment endpoints',
		resourceName: 'Enrichment',
		resourceValue: 'enrichment',
		operations: enrichmentOperations,
	},
	{
		displayName: 'TexAu Search',
		name: 'texAuSearch',
		description: 'TexAu search endpoints',
		resourceName: 'Search',
		resourceValue: 'search',
		operations: searchOperations,
	},
	{
		displayName: 'TexAu Posts',
		name: 'texAuPosts',
		description: 'TexAu post endpoints',
		resourceName: 'Posts',
		resourceValue: 'posts',
		operations: postsOperations,
	},
	{
		displayName: 'TexAu Activities',
		name: 'texAuActivities',
		description: 'TexAu activity endpoints',
		resourceName: 'Activities',
		resourceValue: 'activities',
		operations: activitiesOperations,
	},
	{
		displayName: 'TexAu LinkedIn',
		name: 'texAuLinkedIn',
		description: 'TexAu LinkedIn endpoints',
		resourceName: 'LinkedIn',
		resourceValue: 'linkedIn',
		operations: linkedInOperations,
	},
	{
		displayName: 'TexAu Email',
		name: 'texAuEmail',
		description: 'TexAu email endpoints',
		resourceName: 'Email',
		resourceValue: 'email',
		operations: emailOperations,
	},
	{
		displayName: 'TexAu Web Scraping',
		name: 'texAuWebScraping',
		description: 'TexAu web scraping endpoints',
		resourceName: 'Web Scraping',
		resourceValue: 'webScraping',
		operations: webScrapingOperations,
	},
	{
		displayName: 'TexAu Directory',
		name: 'texAuDirectory',
		description: 'TexAu directory endpoints',
		resourceName: 'Directory',
		resourceValue: 'directory',
		operations: directoryOperations,
	},
	{
		displayName: 'TexAu YouTube',
		name: 'texAuYouTube',
		description: 'TexAu YouTube endpoints',
		resourceName: 'YouTube',
		resourceValue: 'youtube',
		operations: youtubeOperations,
	},
	{
		displayName: 'TexAu Social',
		name: 'texAuSocial',
		description: 'TexAu social endpoints',
		resourceName: 'Social',
		resourceValue: 'social',
		operations: socialOperations,
	},
];
