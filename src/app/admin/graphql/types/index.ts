export type Maybe<T> = T | null;
export type Exact<T extends { [key: string]: any }> = { [K in keyof T]: T[K] };
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
    ID: string;
    String: string;
    Boolean: boolean;
    Int: number;
    Float: number;
};

export type OpenStackProviderConfiguration = {
    __typename?: 'OpenStackProviderConfiguration';
    applicationId: Scalars['String'];
    applicationSecret: Scalars['String'];
    computeEndpoint: Scalars['String'];
    placementEndpoint?: Maybe<Scalars['String']>;
    imageEndpoint: Scalars['String'];
    networkEndpoint: Scalars['String'];
    identityEndpoint: Scalars['String'];
    addressProvider: Scalars['String'];
    addressProviderUUID: Scalars['String'];
};

export type WebProviderConfiguration = {
    __typename?: 'WebProviderConfiguration';
    url: Scalars['String'];
    authToken: Scalars['String'];
};

export type CloudClient = {
    __typename?: 'CloudClient';
    id: Scalars['Int'];
    name: Scalars['String'];
    type: Scalars['String'];
    serverNamePrefix: Scalars['String'];
    visible: Scalars['Boolean'];
    openStackProviderConfiguration?: Maybe<OpenStackProviderConfiguration>;
    webProviderConfiguration?: Maybe<WebProviderConfiguration>;
};

export type CloudFlavour = {
    __typename?: 'CloudFlavour';
    id: Scalars['String'];
    name: Scalars['String'];
    cpus: Scalars['Int'];
    disk: Scalars['Int'];
    ram: Scalars['Int'];
    deviceAllocations?: Maybe<Array<Maybe<CloudDeviceAllocation>>>
};

export type CloudDevice = {
    __typename?: 'CloudDevice';
    identifier: Scalars['String'];
    type: Scalars['String'];
};

export type CloudDeviceAllocation = {
    __typename?: 'CloudDeviceAllocation';
    device: CloudDevice;
    unitCount: Scalars['Int'];
};

export type CloudImage = {
    __typename?: 'CloudImage';
    id: Scalars['String'];
    name: Scalars['String'];
    size: Scalars['Int'];
};

export type CloudInstance = {
    __typename?: 'CloudInstance';
    id?: Maybe<Scalars['String']>;
    name?: Maybe<Scalars['String']>;
    address?: Maybe<Scalars['String']>;
    state?: Maybe<Scalars['String']>;
    fault?: Maybe<CloudInstanceFault>;
    securityGroups?: Maybe<Array<Scalars['String']>>;
};

export type CloudInstanceFault = {
    __typename?: 'CloudInstanceFault';
    message?: Maybe<Scalars['String']>;
    code?: Maybe<Scalars['Int']>;
    details?: Maybe<Scalars['String']>;
    created?: Maybe<Scalars['String']>;
};

export type CloudLimit = {
    __typename?: 'CloudLimit';
    maxTotalRAMSize: Scalars['Int'];
    totalRAMUsed: Scalars['Int'];
    maxTotalInstances: Scalars['Int'];
    totalInstancesUsed: Scalars['Int'];
    maxTotalCores: Scalars['Int'];
    totalCoresUsed: Scalars['Int'];
};

export type DetailedCloudLimit = {
    __typename?: 'DetailedCloudLimit';
    cloudClient: CloudClient;
    cloudLimit?: Maybe<CloudLimit>;
    devicePoolUsage?: Maybe<Array<Maybe<DevicePoolUsage>>>;
    error?: Scalars['String'];
};

export type RoleInput = {
    name: Scalars['String'];
    description?: Maybe<Scalars['String']>;
};

export type Experiment = {
    __typename?: 'Experiment';
    /** Experiment identifier */
    id: Scalars['String'];
    instrument: Instrument;
    proposal: Proposal;
    title: Scalars['String'];
    startDate: Scalars['String'];
    endDate: Scalars['String'];
};

export type ExperimentConnection = {
    __typename?: 'ExperimentConnection';
    pageInfo?: Maybe<PageInfo>;
    data?: Maybe<Array<Maybe<Experiment>>>;
};

export type Flavour = {
    __typename?: 'Flavour';
    id: Scalars['Int'];
    name: Scalars['String'];
    memory: Scalars['Int'];
    cpu: Scalars['Int'];
    computeId: Scalars['String'];
    cloudId: Maybe<Scalars['Int']>;
    devices?: Maybe<Array<Maybe<FlavourDevice>>>
    roleLifetimes?: Maybe<Array<Maybe<RoleLifetime>>>;
    cloudFlavour?: Maybe<CloudFlavour>;
    cloudClient?: Maybe<CloudClient>;
};

export type RoleLifetime = {
    __typename?: 'RoleLifetime';
    id: Scalars['Int'];
    flavour: Flavour;
    role: Maybe<Role>
    lifetimeMinutes: Scalars['Int'];
};

export type DevicePool = {
    __typename?: 'DevicePool';
    id: Scalars['Int'];
    name: Scalars['String'];
    description?: Maybe<Scalars['String']>;
    resourceClass?: Maybe<Scalars['String']>;
    deviceType: Scalars['String'];
    computeIdentifier: Scalars['String'];
    totalUnits?: Scalars['Int'];
    cloudDevice?: Maybe<CloudDevice>;
    cloudClient?: Maybe<CloudClient>;
};

export type CloudResourceClassesResponse = {
    available: Scalars['Boolean'];
    resourceClasses: Maybe<Array<Maybe<Scalars['String']>>>;
}

export type HypervisorResource = {
    resourceClass: Scalars['String'];
    total: Scalars['Int'];
    usage: Scalars['Int'];
}

export type HypervisorAllocation = {
    serverComputeId: Scalars['String'];
}

export type SampleStats = {
    mean: Scalars['Int'];
    standardDeviation: Scalars['Int'];
    sampleCount: Scalars['Int'];
    firstSampleDate: Maybe<Scalars['String']>;
}

export type Hypervisor = {
    id: Scalars['Int'];
    computeId: Scalars['String'];
    hostname: Scalars['String'];
    state?: Maybe<Scalars['String']>;
    status?: Maybe<Scalars['String']>;
    cloudId: Scalars['Int'];
    resources: Array<HypervisorResource>;
    allocations: Array<HypervisorAllocation>;
    instanceRTTStats: Array<Maybe<SampleStats>>
}

export type FlavourAvailability = {
    date: Scalars['String'];
    confidence: Scalars['String'];
    availableUnits: Maybe<Scalars['Int']>;
    totalUnits: Maybe<Scalars['Int']>;
    usedUnits: Maybe<Scalars['Int']>;
};

export type FlavourAvailabilitiesFuture = {
    flavour: Flavour;
    confidence: Scalars['String'];
    availabilities: Array<FlavourAvailability>;
};

export type FlavourDevice = {
    __typename?: 'FlavourDevice';
    devicePool: DevicePool;
    unitCount: Scalars['Int'];
};

export type FlavourConnection = {
    __typename?: 'FlavourConnection';
    pageInfo?: Maybe<PageInfo>;
    data?: Maybe<Array<Maybe<Flavour>>>;
};

export type FlavourLimit = {
    __typename?: 'FlavourLimit';
    id: Scalars['Int'];
    objectId: Scalars['Int'];
    objectType: Scalars['String'];
    objectName: Scalars['String'];
    flavour: Flavour;
};

export type Image = {
    __typename?: 'Image';
    id: Scalars['Int'];
    name: Scalars['String'];
    version: Scalars['String'];
    description?: Maybe<Scalars['String']>;
    icon?: Maybe<Scalars['String']>;
    computeId: Scalars['String'];
    cloudImage?: Maybe<CloudImage>;
    visible: Scalars['Boolean'];
    autologin: Maybe<Scalars['String']>;
    protocols?: Maybe<Array<Maybe<ImageProtocol>>>;
    defaultVdiProtocol?: Maybe<ImageProtocol>;
    secondaryVdiProtocol?: Maybe<ImageProtocol>;
    bootCommand: Scalars['String'];
    cloudClient?: Maybe<CloudClient>;
    cloudId: Maybe<Scalars['Int']>;
    extensionRequestPolicy: Maybe<Scalars['String']>;
};

export type ImageConnection = {
    __typename?: 'ImageConnection';
    pageInfo?: Maybe<PageInfo>;
    data?: Maybe<Array<Maybe<Image>>>;
};

export type ImageProtocol = {
    __typename?: 'ImageProtocol';
    id: Scalars['Int'];
    name: Scalars['String'];
    port: Scalars['Int'];
};

export type InstanceDeviceAllocation = {
    __typename?: 'InstanceDeviceAllocation';
    instance: Instance;
    devicePool: DevicePool;
    unitCount: Scalars['Int'];
}

export type Instance = {
    __typename?: 'Instance';
    id: Scalars['Int'];
    uid: Scalars['String'];
    name: Scalars['String'];
    ipAddress: Scalars['String'];
    comments?: Maybe<Scalars['String']>;
    state: InstanceState;
    members?: Maybe<Array<Maybe<InstanceMember>>>;
    plan?: Maybe<Plan>;
    cloudInstance?: Maybe<CloudInstance>;
    computeId?: Maybe<Scalars['String']>;
    hypervisor?: Maybe<Hypervisor>;
    experiments?: Maybe<Array<Maybe<Experiment>>>;
    protocols?: Maybe<Array<Maybe<ProtocolStatus>>>;
    createdAt: Scalars['String'];
    lastSeenAt?: Maybe<Scalars['String']>;
    lastInteractionAt?: Maybe<Scalars['String']>;
    terminationDate?: Maybe<Scalars['String']>;
    sessions?: Maybe<Array<Maybe<InstanceDesktopSession>>>;
    activeSessions?: Maybe<Array<Maybe<InstanceDesktopSession>>>;
    owner?: Maybe<User>;
    username: Scalars['String'];
    keyboardLayout: Scalars['String'];
    attributes: Maybe<Array<Maybe<InstanceAttribute>>>;
    cloudClient?: Maybe<CloudClient>;
    vdiProtocol: ImageProtocol;
    deviceAllocations: Maybe<Array<Maybe<InstanceDeviceAllocation>>>;
    bookingToken: Maybe<BookingToken>;
    rttSamples: DesktopSessionRttSample[];
};

export type InstanceConnection = {
    __typename?: 'InstanceConnection';
    pageInfo?: Maybe<PageInfo>;
    data?: Maybe<Array<Maybe<Instance>>>;
};

export type InstanceMember = {
    __typename?: 'InstanceMember';
    id: Scalars['Int'];
    user: User;
    role: Scalars['String'];
    createdAt: Scalars['String'];
};

export type InstanceAttribute = {
    __typename?: 'InstanceAttribute';
    id: Scalars['Int'];
    name: Scalars['String'];
    value: Scalars['String'];
};

export type InstanceDesktopSession = {
    __typename?: 'InstanceDesktopSession';
    id: Scalars['Int'];
    instanceId: Scalars['Int'];
    instance: Instance;
    userId: Scalars['String'];
    user: User;
    connectionId: Scalars['String'];
    clientId: Scalars['String'];
    protocol: Maybe<Scalars['String']>;
    role: Scalars['String'];
    createdAt: Scalars['String'];
    updatedAt: Maybe<Scalars['String']>;
    lastSeenAt: Maybe<Scalars['String']>;
    lastInteractionAt: Maybe<Scalars['String']>;
    closedAt: Maybe<Scalars['String']>;
    duration: Scalars['Int'];
    rttSamples: DesktopSessionRttSample[];
}

export type DesktopSessionRttSample = {
    __typename?: 'DesktopSessionRttSample';
    id: Scalars['Int'];
    sessionId: Scalars['Int'];
    date: Scalars['String'];
    samplePeriodMinutes: Scalars['Int'];
    clientMeanRttMs?: Scalars['Float'];
    clientSdRttMs?: Scalars['Float'];
    clientRttSampleCount: Scalars['Int'];
    instanceMeanRttMs?: Scalars['Float'];
    instanceSdRttMs?: Scalars['Float'];
    instanceRttSampleCount: Scalars['Int'];
};

export type InstanceJupyterSession = {
    __typename?: 'InstanceJupyterSession';
    id: Scalars['Int'];
    kernelId: Scalars['String'];
    sessionId: Scalars['String'];
    user: User;
    instance: Instance;
    createdAt: Scalars['String'];
    updatedAt: Scalars['String'];
    active?: Maybe<Scalars['Boolean']>;
    duration: Scalars['Int'];
};

export type InstanceDesktopSessionConnection = {
    __typename?: 'InstanceDesktopSessionConnection';
    pageInfo?: Maybe<PageInfo>;
    data?: Maybe<Array<Maybe<InstanceDesktopSession>>>;
};

export enum InstanceState {
    Unknown = 'UNKNOWN',
    Building = 'BUILDING',
    Starting = 'STARTING',
    Active = 'ACTIVE',
    ActiveMigrating = 'ACTIVE_MIGRATING',
    PartiallyActive = 'PARTIALLY_ACTIVE',
    Stopping = 'STOPPING',
    Stopped = 'STOPPED',
    Rebooting = 'REBOOTING',
    Migrating = 'MIGRATING',
    Unavailable = 'UNAVAILABLE',
    Error = 'ERROR',
    Deleting = 'DELETING',
    Deleted = 'DELETED'
}

export type InstanceStateCount = {
    __typename?: 'InstanceStateCount';
    state: InstanceState;
    count: Scalars['Int'];
};

export type Instrument = {
    __typename?: 'Instrument';
    id: Scalars['Int'];
    name: Scalars['String'];
};

export type Memory = {
    __typename?: 'Memory';
    total: Scalars['Int'];
    max: Scalars['Int'];
    free: Scalars['Int'];
    used: Scalars['Int'];
};

export type Message = {
    __typename?: 'Message';
    message: Scalars['String'];
};

export type BookingRoleConfiguration = {
    role: Role;
    autoAccept: Scalars['Boolean'];
}

export type BookingFlavourRoleConfiguration = {
    flavour: Flavour;
    role?: Maybe<Role>;
    maxInstancesPerReservation?: Maybe<Scalars['Int']>;
    maxDaysReservation?: Maybe<Scalars['Int']>;
}

export type BookingConfiguration = {
    enabled: Scalars['Boolean'];
    maxInstancesPerReservation?: Maybe<Scalars['Int']>;
    maxDaysReservation?: Maybe<Scalars['Int']>;
    cloudId: Scalars['Int'];
    flavours: Array<Flavour>;
    roleConfigurations: Array<BookingRoleConfiguration>;
    flavourRoleConfigurations: Array<BookingFlavourRoleConfiguration>;
};

export type BookingFlavourRoleConfigurationInput = {
    flavourId: Flavour;
    roleId?: Maybe<Scalars['Int']>;
    maxInstancesPerReservation?: Maybe<Scalars['Int']>;
    maxDaysReservation?: Maybe<Scalars['Int']>;
}

export type BookingRoleConfigurationInput = {
    roleId: Scalars['Int'];
    autoAccept: Scalars['Boolean'];
}

export type BookingConfigurationInput = {
    enabled: Scalars['Boolean'];
    maxInstancesPerReservation?: Maybe<Scalars['Int']>;
    maxDaysReservation?: Maybe<Scalars['Int']>;
    cloudId: Scalars['Int'];
    flavourIds: Array<Scalars['Int']>;
    roleConfigurations: Array<BookingRoleConfigurationInput>;
    flavourRoleConfigurations: Array<BookingFlavourRoleConfigurationInput>;
};

export type BookingRequestResponseInput = {
    accepted: Scalars['Boolean'];
    comments: Scalars['String'];
}

export type BookingRequest = {
    id: Scalars['Int'];
    uid: Scalars['String'];
    name: Scalars['String'];
    createdAt: Scalars['String'];
    startDate: Scalars['String'];
    endDate: Scalars['String'];
    owner: User;
    organisers: Array<User>;
    state: Scalars['String'];
    flavours: Array<BookingRequestFlavour>;
    history: Array<BookingRequestHistory>;
};

export type BookingRequestFlavour = {
    id: Scalars['Int'];
    flavour: Flavour;
    quantity: Scalars['Int'];
};

export type BookingRequestHistory = {
    id: Scalars['Int'];
    state: Scalars['String'];
    actor: User;
    comments?: Maybe<Scalars['String']>;
    date: Scalars['String'];
};

export type BookingToken = {
    id: Scalars['Int'];
    uid: Scalars['String'];
    flavour: Flavour;
    owner?: Maybe<User>;
    instance?: Maybe<Instance>;
    bookingRequest: BookingRequest;
};

export type Mutation = {
    __typename?: 'Mutation';
    /** Create an image */
    createImage: Image;
    /** Update an image */
    updateImage: Image;
    /** Delete an image */
    deleteImage: Image;
    /** Create a flavour */
    createFlavour: Flavour;
    /** Update an flavour */
    updateFlavour: Flavour;
    /** Delete a flavour */
    deleteFlavour: Flavour;
    /** Create a device pool */
    createDevicePool: DevicePool;
    /** Update a device pool */
    updateDevicePool: DevicePool;
    /** Delete a device pool */
    deleteDevicePool: DevicePool;
    /** Create or update booking configuration */
    createOrUpdateBookingConfiguration: BookingConfiguration;
    /** Create a plan */
    createPlan: Plan;
    /** Update a plan */
    updatePlan: Plan;
    /** Delete a plan */
    deletePlan: Plan;
    /** Reboot an instance */
    rebootInstance: Message;
    /** Start an instance */
    startInstance: Message;
    /** Shutdown an instance */
    shutdownInstance: Message;
    /** Delete an instance */
    deleteInstance: Message;
    /** Migrate a cloud instance */
    migrateCloudInstance: Scalars['Boolean'];
    /** Update an instance termination date */
    updateInstanceTerminationDate: Message;
    /** respond to a booking request */
    bookingRequestResponse: BookingRequestHistory;
};


export type OrderBy = {
    name: Scalars['String'];
    ascending?: Maybe<Scalars['Boolean']>;
};

export type PageInfo = {
    __typename?: 'PageInfo';
    currentPage: Scalars['Int'];
    totalPages: Scalars['Int'];
    count: Scalars['Int'];
    offset: Scalars['Int'];
    limit: Scalars['Int'];
    hasNextPage: Scalars['Boolean'];
    hasPrevPage: Scalars['Boolean'];
};

export type Pagination = {
    offset: Scalars['Int'];
    limit?: Maybe<Scalars['Int']>;
};

export type Parameter = {
    name?: Maybe<Scalars['String']>;
    value?: Maybe<Scalars['String']>;
};

export type Plan = {
    __typename?: 'Plan';
    id: Scalars['Int'];
    image?: Maybe<Image>;
    flavour?: Maybe<Flavour>;
    preset: Scalars['Boolean'];
};

export type PlanConnection = {
    __typename?: 'PlanConnection';
    pageInfo?: Maybe<PageInfo>;
    data?: Maybe<Array<Maybe<Plan>>>;
};

export type Proposal = {
    __typename?: 'Proposal';
    id: Scalars['Int'];
    identifier: Scalars['String'];
    title: Scalars['String'];
};

export type ProtocolStatus = {
    __typename?: 'ProtocolStatus';
    protocol: ImageProtocol;
    active: Scalars['Boolean'];
};

export type Query = {
    __typename?: 'Query';
    /** The authenticated user */
    viewer?: Maybe<User>;
    /** Get all plans */
    plans: PlanConnection;
    /** Get experiments */
    experiments: ExperimentConnection;
    /** Count experiments */
    countExperiments: Scalars['Int'];
    /** Get all flavours */
    flavours: FlavourConnection;
    /** Count all flavours */
    countFlavours: Scalars['Int'];
    /** Get all device pools */
    devicePools: Array<DevicePool>;
    /** Get all cloud resource classes */
    cloudResourceClasses: CloudResourceClassesResponse;
    /** Determine if hypervisors are available */
    hypervisorsAvailable: boolean;
    /** Get all hypervisors */
    hypervisors: Array<Hypervisor>;
    /** Get all flavour availabilities futures */
    flavourAvailabilitiesFutures: Array<FlavourAvailabilitiesFuture>;
    /** Get booking configuration for a cloud client */
    bookingConfigurationForCloudClient: BookingConfiguration;
    /** Get booking requests */
    bookingRequests: Array<BookingRequest>;
    /** Get all images */
    images: ImageConnection;
    /** Count all images */
    countImages: Scalars['Int'];
    /** Get all instruments */
    instruments?: Maybe<Array<Instrument>>;
    /** Get all image protocols */
    imageProtocols?: Maybe<Array<Maybe<ImageProtocol>>>;
    /** Get all instances */
    instances: InstanceConnection;
    /** Count all instances */
    countInstances: Scalars['Int'];
    instance: Instance;
    /** Get recently created instances */
    recentInstances: InstanceConnection;
    /** Count all instances for a given state */
    countInstancesForState: Scalars['Int'];
    /** Count all instances for a given set of states */
    countInstancesForStates?: Maybe<Array<Maybe<InstanceStateCount>>>;
    /** Count all device units used by device pools */
    devicePoolUsage?: Maybe<Array<Maybe<DevicePoolUsage>>>;
    /**
     * Get all instance sessions
     *    activeInstanceSessions
     * Get all users
     */
    users: UserConnection;
    /** Count all users */
    countUsers: Scalars['Int'];
    /** Get user by their identifier */
    user: User;
    /** Get all roles */
    roles?: Maybe<Array<Maybe<Role>>>;
    /** Get memory information for the server instance */
    memory: Memory;
    /** Get images from cloud provider */
    cloudImages?: Maybe<Array<Maybe<CloudImage>>>;
    /** Get flavours from cloud provider */
    cloudFlavours?: Maybe<Array<Maybe<CloudFlavour>>>;
    /** Get devices from cloud provider */
    cloudDevices?: Maybe<Array<Maybe<CloudDevice>>>;
    /** Get cloud limits */
    cloudLimits?: Maybe<CloudLimit>;
    /** Get all sessions */
    sessions?: Maybe<InstanceDesktopSessionConnection>;
};


export type InstanceFilterInput = {
    ids: Maybe<Array<Maybe<Scalars['Int']>>>;
    nameLike: Maybe<Scalars['String']>;
    instrumentId: Maybe<Scalars['Int']>;
    imageId: Maybe<Scalars['Int']>;
    flavourId: Maybe<Scalars['Int']>;
    state: Maybe<Scalars['String']>;
    ownerId: Maybe<Scalars['String']>;
    devicePoolId: Maybe<Scalars['Int']>;
}

export type ExperimentFilterInput = {
    userId: Maybe<Scalars['String']>;
    proposalLike: Maybe<Scalars['String']>;
}

export type UserFilterInput = {
    ids: Maybe<Array<Maybe<Scalars['String']>>>;
    role: Maybe<Scalars['String']>;
    activated: Maybe<Scalars['Boolean']>;
}

export type Role = {
    __typename?: 'Role';
    id: Scalars['Int'];
    name: Scalars['String'];
    description: Scalars['String'];
    expiresAt: Scalars['String'];
};

export type UserRole = {
    __typename?: 'UserRole';
    role: Role;
    expiresAt: Maybe<Scalars['String']>;
};

export type FlavourInput = {
    name: Scalars['String'];
    memory: Scalars['Int'];
    cpu: Scalars['Int'];
    cloudId?: Maybe<Scalars['Int']>;
    computeId: Scalars['String'];
    instrumentIds?: Maybe<Array<Maybe<Scalars['Int']>>>
    roleIds?: Maybe<Array<Maybe<Scalars['Int']>>>
    roleLifetimes?: Maybe<Array<Maybe<RoleLifetimeInput>>>;
};

export type DevicePoolInput = {
    name: Scalars['String'];
    description?: Maybe<Scalars['String']>;
    computeIdentifier: Scalars['String'];
    deviceType: Scalars['String'];
    totalUnits?: Scalars['Int'];
    resourceClass?: Scalars['String'];
    cloudId?: Maybe<Scalars['Int']>;
};

export type RoleLifetimeInput = {
    id?: Maybe<Scalars['Int']>;
    roleId?: Maybe<Scalars['Int']>;
    lifetimeMinutes: Scalars['Int'];
};

export type ImageInput = {
    name: Scalars['String'];
    version?: Maybe<Scalars['String']>;
    description?: Maybe<Scalars['String']>;
    icon?: Maybe<Scalars['String']>;
    cloudId?: Maybe<Scalars['Int']>;
    computeId: Scalars['String'];
    visible: Scalars['Boolean'];
    protocolIds?: Maybe<Array<Scalars['Int']>>;
    defaultVdiProtocolId?: Maybe<Scalars['Int']>;
    secondaryVdiProtocolId?: Maybe<Scalars['Int']>;
    bootCommand?: Maybe<Scalars['String']>;
    autologin?: Maybe<Scalars['String']>;
    extensionRequestPolicy?: Maybe<Scalars['String']>;
    clonePlansFromImageId?: Maybe<Scalars['Int']>;
};

export type UserInput = {
    instanceQuota: Scalars['Int'],
    admin: Scalars['Boolean'];
    guest: Scalars['Boolean'];
    guestExpiresAt: Scalars['String'];
    groupIds: Maybe<Array<Maybe<Scalars['Int']>>>
};

export type PlanInput = {
    imageId: Scalars['Int'];
    flavourId: Scalars['Int'];
    preset: Scalars['Boolean'];
};

export type OpenStackProviderConfigurationInput = {
    applicationId: Scalars['String'];
    applicationSecret: Scalars['String'];
    computeEndpoint: Scalars['String'];
    imageEndpoint: Scalars['String'];
    networkEndpoint: Scalars['String'];
    identityEndpoint: Scalars['String'];
    addressProvider: Scalars['String'];
    addressProviderUUID: Scalars['String'];
};

export type WebProviderConfigurationInput = {
    url: Scalars['String'];
    authToken: Scalars['String'];
};

export type CloudClientInput = {
    name: Scalars['String'];
    type: Scalars['String'];
    serverNamePrefix: Scalars['String'];
    visible: Scalars['Boolean'];
    openStackProviderConfiguration?: Maybe<OpenStackProviderConfigurationInput>;
    webProviderConfiguration?: Maybe<WebProviderConfigurationInput>;
};

export type SystemNotificationInput = {
    level: Scalars['String'];
    type: Scalars['String'];
    message: Scalars['String'];
    activatedAt?: Maybe<Scalars['String']>;
};

export type SecurityGroupInput = {
    name: Scalars['String'];
    cloudId?: Maybe<Scalars['Int']>;
};

export type Employer = {
    __typename?: 'User';
    id: Scalars['Int'];
    name?: Maybe<Scalars['String']>;
    town?: Maybe<Scalars['String']>;
    countryCode?: Maybe<Scalars['String']>;
};

export type User = {
    __typename?: 'User';
    id: Scalars['String'];
    firstName?: Maybe<Scalars['String']>;
    lastName?: Maybe<Scalars['String']>;
    email?: Maybe<Scalars['String']>;
    fullName?: Maybe<Scalars['String']>;
    affiliation?: Maybe<Employer>;
    instances?: Maybe<Array<Maybe<Instance>>>;
    experiments?: Maybe<Array<Maybe<Experiment>>>;
    activeUserRoles?: Maybe<Array<Maybe<UserRole>>>;
    groups?: Maybe<Array<Maybe<Role>>>;
    lastSeenAt?: Maybe<Scalars['String']>;
    activatedAt?: Maybe<Scalars['String']>;
    instanceQuota?: Maybe<Scalars['Int']>;
};

export type UserConnection = {
    __typename?: 'UserConnection';
    pageInfo?: Maybe<PageInfo>;
    data?: Maybe<Array<Maybe<User>>>;
};

export type NumberInstancesByFlavour = {
    __typename?: 'NumberInstancesByFlavour';
    id: Scalars['Int'];
    name: Scalars['String'];
    total: Scalars['Int'];
};

export type DevicePoolUsage = {
    __typename?: 'DevicePoolUsage';
    devicePoolId: Scalars['Int'];
    devicePoolName: Scalars['String'];
    totalUnits: Scalars['Int'];
    usedUnits: Scalars['Int'];
};

export type NumberInstancesByImage = {
    __typename?: 'NumberInstancesByImage';
    id: Scalars['Int'];
    version: Scalars['String'];
    name: Scalars['String'];
    total: Scalars['Int'];
};

export type NumberInstancesByCloudClient = {
    __typename?: 'NumberInstancesByCloudClient';
    id: Scalars['Int'];
    name: Scalars['String'];
    total: Scalars['Int'];
};

export type SystemNotification = {
    __typename?: 'SystemNotification';
    id: Scalars['Int'];
    level: Scalars['String'];
    type: Scalars['String'];
    message: Scalars['String'];
    activatedAt?: Maybe<Scalars['String']>;
};

export type SecurityGroup = {
    __typename?: 'SecurityGroup';
    id: Scalars['Int'];
    name: Scalars['String'];
    cloudId: Maybe<Scalars['Int']>;
    cloudClient?: Maybe<CloudClient>;
};

export type SecurityGroupFilter = {
    __typename?: 'SecurityGroupFilter';
    id: Scalars['Int'];
    securityGroup: SecurityGroup;
    objectId: Scalars['Int'];
    objectType: Scalars['String'];
    objectName: Maybe<Scalars['String']>;
};

export type SecurityGroupFilterInput = {
    securityGroupId: Scalars['Int'];
    objectId: Scalars['Int'];
    objectType: Scalars['String'];
};

export type CloudSecurityGroup = {
    name: Scalars['String'];
    integration: Maybe<SecurityGroup>;
};

export type ApplicationCredentialDetail = {
    __typename?: 'ApplicationCredentialDetail';
    id: Scalars['Int'];
    name: Scalars['String'];
    applicationId: Scalars['String'];
    lastUsedAt: Scalars['String'];
};

export type ApplicationCredential = {
    __typename?: 'ApplicationCredential';
    id: Scalars['Int'];
    name: Scalars['String'];
    applicationId: Scalars['String'];
    applicationSecret: Scalars['String'];
};

export type ApplicationCredentialInput = {
    name: Scalars['String'];
};

export type InstanceExtensionRequest = {
    __typename?: 'InstanceExtensionRequest';
    id: Scalars['Int'];
    comments: Scalars['String'];
    createdAt: Scalars['String'];
    instance: Instance;
};

export type InstanceExtensionResponseInput = {
    handlerId: Scalars['String'];
    handlerComments: Scalars['String'];
    accepted: Scalars['Boolean'];
    terminationDate: Scalars['String'];
};
