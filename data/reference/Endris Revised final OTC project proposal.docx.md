‎ **Adama Science and Technology University**

**College of Civil Engineering and Architecture**

**Department of Architecture** 

**Community Service project proposal**

**Title of the Project: Design and implementation of an interactive web-based geospatial database for tourist attraction sites in East Shewa Zone, Oromia region, Ethiopia.**

**Client: Oromia Tourism Commission (OTC)**

**NAME OF THE PRINCIPAL INITIATOR (PI): Mr. Gemechu Kaba (MSc. in Geodesy and Geomatics Engineering)**

> > > **NAME OF Co-PI: Dr.Endris Mohammed (From computer Science and Engineering)**

**List of Interested members:**

1. Mr.Daniel Mitiku (MSc. in computer science and Engineering),  
2. Yosef Abebe (MSc. in Geo-informatics),  
3. Mr. Anteneh Lemmi (MSc. in Geo-informatics),  
4. Mr. Ahimed Tola (MSc. in Geo-informatics), and   
5. Interested staff registered at the department  
 


**February 2026**

**COMMUNITY SERVICE PROJECT PROPOSAL APPLICATION FORM (FORM I)**

**Adama Science and Technology University (ASTU)**

**Office of Community Service and Technology Transfer**

***: 1888, ADAMA, Fax: \+251-0221100046***

        ***: \+251- 228110770-                                   E-mail:***

COMMUNITY SERVICE PROJECT FUND APPLICATION FORM I 

*TO BE COMPLETED BY THE PRINCIPAL INITIATOR*

| I.TITLE OF TH                                                               Project Title: Development of an interactive web-based geospatial database for tourist attraction sites in East Shewa zone, Oromia region, Ethiopia |  |  |
| :---- | :---- | :---- |
| **II. NAME OF PROJECT PRINCIPAL INITIATOR (PI) Mr. Gemechu Kaba (MSc.in Geodesy and Geomatics Engineering)** | **VI. DURATION OF THE PROJECT** |  |
|  | **COMMENCEMENT** | **TERMINATION** |
| **Co-PI:  Dr.Endris Mohammed (From computer Science and Engineering)**   |  |         |
|  | **vii.   Amount   of   fund   requested  in Birr:** 780,129 (Seven hundred eighty thousand one hundred twenty nine ) |  |
|  |  |  |
|  |  |  |
|  |  |  |
| **IV. PROJECT CODE NO** |  |  |
| **OCSTT:** |  |  |
| **NAME OF THE FACULTY/DEPARTMENT: School of Civil Engineering and Architecture/ Architecture Department** | **VIII. PROJECT SPONSORING BODY (Tic):** |  |
|  | **ASTU** |   |
|  | **ASTU & Other** |   |
| **ADDRESS:  ASTU** |  |  |
| **FAX:** |  |  |
| **P.O.BOX** |  |  |

N.B. Read the Project Application Form Guidelines carefully before filling the application form.

**ONLY FOR OFFICE USE**

1. FOR THE DEPARTMENT/SECTION

| I. SECTOR/ DEPARTMENT/FIELD | II. DATE OF RECEIVED BY ORP |
| :---- | :---- |
|  |  |

   2. **FOR SCHOOL**

| III. SCHOOL / SECTOR /ORGANIZATION | IV. DATE OF RECIEVED |
| :---- | :---- |
|  |  |

   3. **FOR UNIVERSITY OCS**

| V. PROJECT CODE NO	. | VI. PROJECT APPLICATION | VII. DATE |
| :---- | :---- | :---- |
| **RECEIVED** |  |  |

**Executive Summary**

‎‎Tourism is a key driver of economic growth and sustainable development worldwide. According to the World Tourism Organization, tourism contributes significantly to global GDP and employment, particularly in developing regions where it supports local livelihoods and infrastructure development. In Ethiopia, tourism is recognized as a strategic sector for economic diversification and regional development.

‎‎The East Shewa Zone in the Oromia region possesses rich tourism resources, including natural landscapes, cultural heritage sites, and recreational destinations. Despite this potential, tourism development in the zone remains constrained by fragmented information systems, limited digital visibility, and inadequate spatial data management.

‎‎Currently, tourism data in East Shewa Zone are stored in disparate formats across institutions, often lacking geographic referencing and standardized databases. This limits effective planning, decision-making, and destination marketing. Traditional tourism information systems rely primarily on textual reports and static maps, which do not support interactive spatial analysis or real-time data access.

‎‎Geographic Information Systems (GIS) and Web-GIS technologies provide innovative solutions for tourism management by enabling spatial data integration, visualization, and analysis. Web-based geospatial platforms allow users to interact with maps, query tourism information, and analyze spatial relationships. These capabilities enhance tourism planning, accessibility, and user engagement (Chang, 2019; Li & Gong, 2020).

‎‎This project proposes the design and implementation of an interactive web-based geospatial database for tourist attraction sites in East Shewa Zone. The system will be: Digitally document tourism resources, Integrate spatial and attribute data, Provide interactive mapping services, Support spatial analysis and decision-making, Enhance tourism information accessibility.‎

‎The geospatial database will be be built using open-source technologies, including PostgreSQL/PostGIS for spatial data management and Web-GIS frameworks for map visualization. The system will be enable stakeholders to access up-to-date tourism information, conduct spatial queries, and support evidence-based planning.

‎‎Expected outcomes include centralized tourism geospatial database and Interactive Web-GIS platform which shall contribute to improved tourism visibility, enhanced decision-support capabilities and sustainable tourism development.‎

‎By leveraging modern geospatial technologies, the project bridges the gap between tourism potential and digital information systems. It supports regional development goals, enhances tourism promotion, and provides practical tools for stakeholders in tourism management.

‎

**Contents**  
[1.0 Introduction	7](#1.0-introduction)

[1.1Background and Justifications	8](#1.1background-and-justifications)

[1.2 Problem Statement‎	10](#1.2-problem-statement‎)

[1.3 Objectives of the project	11](#1.3-objectives-of-the-project)

[1.3.1 General Objective	11](#1.3.1-general-objective)

[1.5 Scope of the Project	13](#1.5-scope-of-the-project)

[‎‎ 1.5.1 Scope of the Project	13](#‎‎-1.5.1-scope-of-the-project)

[‎ 2.2 Application of Web Pages and Geospatial Technology in Tourism	15](#‎-2.2-application-of-web-pages-and-geospatial-technology-in-tourism)

[2.3 Web-GIS and Smart Tourism Systems	16](#2.3-web-gis-and-smart-tourism-systems)

[2.5 The Tourism Industry in Africa	17](#2.5-the-tourism-industry-in-africa)

[2.6 Spatial Databases and Open-Source Geospatial Technologies	18](#2.6-spatial-databases-and-open-source-geospatial-technologies)

[‎ 2.7 Tourism Information Systems (TIS)	19](#‎-2.7-tourism-information-systems-\(tis\))

[3.‎ METHODOLOGY OF THE PROJECT	21](#3.‎-methodology-of-the-project)

[‎ 3.2 Description of the Project Area	21](#‎-3.2-description-of-the-project-area)

[3.3 Project Design	22](#3.3-project-design)

[‎ 3.6 Data preprocessing	23](#‎-3.6-data-preprocessing)

[3.7 Spatial Database Design	24](#3.7-spatial-database-design)

[‎‎‎ 3.7.3 Physical Database Implementation	24](#‎‎‎-3.7.3-physical-database-implementation)

[‎‎ 3.8 System Architecture Design	24](#‎‎-3.8-system-architecture-design)

[‎‎ 3.9.1 Core Functionalities	25](#‎‎-3.9.1-core-functionalities)

[3.13 Required data and material	28](#3.13-required-data-and-material)

[3.13 Project Work Plan and cost breakdown	29](#3.13-project-work-plan-and-cost-breakdown)

[References ‎	35](#references-‎)

[PROJECT INITIATOR	36](#project-initiator)

[NAME	RESPONSIBILITY SIGNATURE DATE	36](#name-responsibility-signature-date)

[Amount of Approved Budget:	37](#amount-of-approved-budget:)

**List of Tables**

[Table 1: Required data and material	28](#table-1:-required-data-and-material)  
[Table 2: List of tourist attraction sites in east Shewa zone	29](#table-2:-list-of-tourist-attraction-sites-in-east-shewa-zone-\(source:-east-shewa-tourism-office,-2018\))  
[Table 3: Work plan of the Project	31](#heading)  
[Table 4: Estimated cost breakdown of the project	32](#table-4:-estimated-cost-breakdown-of-the-project)  
**List of Figures**

[Figure 1: Location map of the project area	21](#figure-1:-location-map-of-the-project-area)  
[‎Figure 2: Flowchart of system architecture	25](#‎figure-2:-flowchart-of-system-architecture)  
[Figure 3: proposed Conceptual Framework Diagram	26](#figure-3:-proposed-conceptual-framework-diagram)  
‎

**1.0 Introduction**

‎‎Tourism is one of the fastest-growing economic sectors globally and plays a significant role in regional development, employment creation, and cultural exchange. According to the World Tourism Organization (UNWTO, 2023), tourism contributes approximately 10% of global GDP and supports millions of jobs worldwide. In developing countries, tourism is increasingly recognized as a strategic sector for poverty reduction and sustainable development.

‎Ethiopia possesses diverse natural, cultural, and historical tourism resources. The country is internationally known for attractions such as Lalibela, Simien Mountains National Park, and Lake Tana. However, many regional tourist destinations remain under-documented and inadequately promoted due to limited digital information systems and poor spatial data management.

‎‎The East Shewa Zone in the Oromia Region is endowed with significant tourism potential, including crater lakes, cultural heritage sites, wildlife habitats, and recreational landscapes. Despite this potential, tourism development in the zone faces challenges such as fragmented data storage, absence of centralized geospatial databases, limited online visibility, and insufficient decision-support systems for planners.

‎‎Geographic Information Systems (GIS) and Web-based spatial technologies have transformed how tourism information is collected, stored, analyzed, and disseminated. Web-GIS platforms enable interactive visualization, real-time data access, spatial querying, and route planning (Chang, 2019; Li & Gong, 2020). The integration of spatial databases such as PostgreSQL/PostGIS with web mapping libraries like Leaflet enhances accessibility and supports evidence-based tourism management.

‎‎Studies have shown that geospatial databases improve tourism planning by enabling spatial analysis of accessibility, infrastructure distribution, and visitor flow patterns (Buhalis & Amaranggana, 2015). Furthermore, interactive web-based systems enhance user engagement, improve tourist satisfaction, and increase destination competitiveness.

‎‎However, in many regional areas of Ethiopia, including East Shewa Zone, tourism information remains scattered across institutions in non-digital or non-spatial formats. This limits coordinated planning, investment decisions, and marketing strategies. The absence of an integrated web-based geospatial tourism database creates a gap between tourism potential and effective development.

‎‎Therefore, this project aims to design and implement an interactive web-based geospatial database that will Digitally document tourist attraction sites, Integrate spatial and attribute data, Provide interactive web mapping and querying capabilities, Support sustainable tourism planning and management.

‎‎By leveraging modern GIS and web technologies, the system will be facilitate improved decision-making, enhance tourism promotion, and contribute to sustainable tourism development in East Shewa Zone.

# **1.1Background and Justifications** {#1.1background-and-justifications}

‎‎Tourism is widely recognized as a significant driver of economic growth, cultural exchange, and sustainable development. The World Tourism Organization (UNWTO, 2023\) reports that tourism contributes substantially to global GDP and employment, particularly in developing countries where it supports local livelihoods and infrastructure development. The increasing integration of digital technologies in tourism management has transformed how destinations are promoted, managed, and experienced (Buhalis & Amaranggana, 2015).

‎‎Geographic Information Systems (GIS) and Web-GIS technologies provide powerful tools for spatial data management, visualization, and decision support in tourism planning. GIS enables the integration of spatial and attribute data, allowing stakeholders to analyze tourism resources, infrastructure, and accessibility in a systematic manner (Chang, 2019). Web-based GIS platforms further enhance accessibility by providing interactive mapping services that can be accessed through web browsers, eliminating the need for specialized desktop software (Peng & Tsou, 2003).

‎‎In Ethiopia, tourism is identified as a strategic sector for economic diversification and sustainable development. The country hosts diverse tourism attractions, including natural landscapes, cultural heritage sites, and historical monuments. However, many regional tourism destinations remain underutilized due to limited digital information systems and weak spatial data management (Alemayehu & Tesfaye, 2020). The absence of centralized and interactive tourism information platforms restricts visibility, planning efficiency, and coordinated marketing efforts.

‎‎The East Shewa Zone in the Oromia Region possesses significant tourism potential, including lakes, cultural heritage sites, and recreational landscapes. Despite this potential, tourism information in the zone remains fragmented and often stored in non-digital formats. This fragmentation limits data accessibility, spatial analysis, and evidence-based decision-making for tourism development.

‎‎Studies have shown that Web-GIS systems improve tourism management by providing interactive spatial information, enhancing destination marketing, and supporting strategic planning (Li & Gong, 2020). Interactive geospatial platforms allow users to search, visualize, and analyze tourism data in real time, improving user engagement and decision-making. Moreover, spatial databases such as PostgreSQL/PostGIS enable efficient storage and querying of geospatial data, ensuring data integrity and multi-user accessibility (Obe & Hsu, 2015).

‎‎ 

The lack of an integrated web-based geospatial tourism database in East Shewa Zone represents a critical gap in tourism management and digital transformation. Without such systems, tourism stakeholders face challenges in: Accessing up-to-date spatial information, Coordinating tourism promotion efforts, Planning infrastructure development, Monitoring tourism resource distribution, and Enhancing visitor information services.

‎‎Addressing these challenges requires the development of an interactive Web-GIS platform that integrates spatial and attribute data into a centralized database. Such a system will be enhance tourism visibility, improve spatial decision support, and contribute to sustainable tourism development.

‎‎To modernize the existing conventional tourism activities in East Shewa Zone, the Oromia Tourism Commission (OTC) requested Adama Science and Technology Unicersity (ASTU) to develop an interactive web-based geospatial database for the tourist attraction sites in East Shewa zone as part of community service which is the main objective and initiative of this proposal.

# **1.2 Problem Statement‎** {#1.2-problem-statement‎}

‎Tourism is recognized globally as a key driver of economic growth, employment creation, and regional development. The World Tourism Organization (UNWTO, 2023\) reports that tourism contributes significantly to global GDP and plays a crucial role in achieving sustainable development goals, particularly in developing countries. In Ethiopia, tourism has been identified as a strategic sector for economic diversification and poverty reduction.

‎Despite Ethiopia’s rich natural and cultural endowments, many regional tourism destinations remain under-documented, under-promoted, and poorly managed due to limited information systems and weak digital infrastructure. The East Shewa Zone in the Oromia Region possesses significant tourism potential, including crater lakes, wildlife areas, cultural heritage sites, and recreational landscapes. However, tourism development in the zone remains constrained by inadequate spatial data management and limited technological integration.

‎‎One of the primary challenges facing tourism management in East Shewa Zone is the absence of a centralized and interactive geospatial database. Tourism data are fragmented across institutions, often stored in paper-based or non-spatial digital formats, and lack standardized geographic referencing. This fragmentation limits effective coordination among stakeholders and weakens evidence-based planning.

‎‎Project shows that Geographic Information Systems (GIS) and Web-GIS technologies significantly enhance tourism planning, destination marketing, and spatial decision-making (Buhalis & Amaranggana, 2015; Li & Gong, 2020). GIS-based tourism systems enable spatial analysis of accessibility, infrastructure distribution, visitor flow patterns, and environmental impacts. Furthermore, interactive web-based platforms improve information dissemination, user engagement, and destination competitiveness (Chang, 2019).

‎‎However, in many developing regions, including parts of Ethiopia, tourism management still relies on conventional methods with minimal integration of geospatial technologies. The lack of an integrated web-based spatial information system results in: Limited online visibility of tourist attractions, Inefficient infrastructure planning and investment prioritization, Poor monitoring of tourism resource distribution, Restricted access to up-to-date tourism information for visitors. ‎Without a structured geospatial database and interactive web platform, tourism stakeholders in East Shewa Zone lack a reliable decision-support tool for sustainable development. This creates a gap between the zone’s tourism potential and its actual contribution to regional socio-economic growth.

‎‎Therefore, there is a critical need to design and implement an interactive web-based geospatial database that integrates spatial and attribute data for tourist attraction sites in East Shewa Zone. Such a system would enhance tourism promotion, support spatial planning, improve data accessibility, and contribute to sustainable tourism management.

# **1.3 Objectives of the project** {#1.3-objectives-of-the-project}

# **1.3.1 General Objective** {#1.3.1-general-objective}

‎To design and implement an interactive web-based geospatial database for tourist attraction sites in East Shewa Zone that integrates spatial and attribute data to support tourism promotion, planning, and sustainable management.

‎‎**1.3.2 Specific Objectives**

‎‎1. To conduct comprehensive inventory of tourist attraction sites and surrounding public facilities in East Shewa Zone through field survey and secondary data collection.

‎‎2. To collect spatial and non-spatial data of each site, and nearby public facilities and preprocess using GIS techniques.

‎‎3. To design and implement a spatial database using PostgreSQL/PostGIS for structured storage and management of tourism data.

‎‎4. To develop an interactive Web-GIS platform that enables visualization and querying of tourist attraction sites.

‎‎5. To conduct functional and performance test of the developed interactive Web-GIS system.

‎‎**1.4 Significance of the project**

**‎**Tourism is increasingly recognized as a strategic sector for economic growth, employment generation, and sustainable development. According to the World Tourism Organization, tourism contributes significantly to national economies and supports local development initiatives. However, effective tourism development requires accurate, accessible, and well-managed spatial information systems.‎

‎This project is significant in several dimensions:

‎**1.4.1 Practical Significance**

‎The project will provide a centralized and interactive Web-GIS platform that integrates spatial and attribute data of tourist attraction sites in East Shewa Zone. This system will: Improve digital documentation of tourism resources, Enhance accessibility of tourism information for visitors, Support infrastructure planning and site prioritization, and facilitate real-time data updating and management. 

‎‎By offering an interactive mapping interface, the system will improve destination visibility and marketing at zonal and regional levels.

‎**1.4.2 Policy and Planning Significance**

‎‎The developed geospatial database will serve as a decision-support tool for tourism planners, policymakers, and local administrators. Spatial analysis tools (e.g., accessibility, proximity, and buffer analysis) will enable:  Evidence-based investment decisions, Infrastructure gap analysis, Sustainable resource allocation, and Monitoring of tourism development patterns.‎

‎This supports strategic tourism planning aligned with regional development policies in Oromia Region.

3. **Contributions to academic and research**

   

This project contributes to the growing body of knowledge on GIS-based tourism information system. It will demonstrate the practical integration of: Spatial database management (PostGIS), web-based GIS technology, tourism resource inventory methods, and spatial decision-support systems. In addition, it may serve as a reference model for similar Zonal-level tourism information systems in Ethiopia and other developing countries.

# **1.5 Scope of the Project** {#1.5-scope-of-the-project}

# **‎‎ 1.5.1 Scope of the Project** {#‎‎-1.5.1-scope-of-the-project}

**‎‎**‎‎The project is geographically limited to tourist attraction sites located within East Shewa Zone of Oromia Region, Ethiopia. The system will be focus exclusively on spatial and attribute data relevant to this administrative boundary.

‎‎‎‎The project covers: Identification and inventory of tourist attraction sites, Collection of spatial (coordinates, elevation, accessibility) and non-spatial (name, description, facilities, category) data, Development of a spatial database using PostgreSQL/PostGIS, Design and implementation of an interactive Web-GIS platform, Basic spatial analyses such as: Accessibility analysis, Buffer analysis, Proximity analysis, Usability evaluation of the developed system.‎

‎The project does not include detailed environmental impact assessment or advanced tourism demand forecasting models.

‎‎The system will be: Utilize open-source GIS and web technologies, Provide interactive mapping, search, and query functions, Support route visualization and site information display, and Be accessible through web browsers.

‎Mobile application development and advanced AI-based recommendation systems are beyond the scope of this project.

‎‎‎The project covers: Data collection during the project implementation period, System development and testing within the project timeframe, Evaluation conducted during pilot implementation, ‎Long-term monitoring and maintenance beyond the project duration are not included.

‎

‎‎**2\. Literature review**

‎‎Tourism has become one of the fastest-growing sectors globally, contributing significantly to economic development, employment generation, and cultural exchange. The integration of geospatial technologies into tourism planning and management has transformed how destinations are analyzed, promoted, and managed. Geographic Information Systems (GIS), spatial databases, and Web-GIS platforms provide powerful tools for mapping, spatial analysis, decision support, and public information dissemination.

‎‎This chapter reviews existing literature under major thematic areas: (1) GIS in tourism planning, (2) Web-GIS and smart tourism systems, (3) Spatial databases and open-source technologies, (4) Tourism information systems in developing countries, and (5) Project gaps in the Ethiopian context.

‎**2.1 GIS in Tourism Planning and Management**

‎‎GIS has been widely applied in tourism resource inventory, suitability analysis, site selection, accessibility assessment, and environmental impact evaluation. According to Longley et al. (2015), GIS enables spatial data integration, analysis, and visualization, which are essential for decision-making in spatially dependent sectors such as tourism.

‎‎Several projects have demonstrated the importance of GIS in tourism planning. Several studies show that GIS supports sustainable tourism by enabling spatial modeling of environmental sensitivity and infrastructure development. Similarly, Chang (2019) highlights that GIS-based tourism planning improves spatial accuracy and reduces decision-making uncertainty.

‎‎Tourism suitability analysis commonly employs multi-criteria evaluation (MCE) integrated with GIS. Malczewski (2004) emphasizes that GIS-based MCE allows planners to evaluate multiple environmental and socio-economic factors simultaneously. These techniques are particularly useful for identifying potential tourism zones, optimizing infrastructure placement, and managing protected areas.

‎‎Furthermore, spatial accessibility analysis has become an important component of tourism project. Accessibility influences tourist flows, economic viability, and service distribution. GIS-based network analysis tools enable route optimization, travel-time estimation, and service area delineation.

‎‎However, many traditional GIS-based tourism studies rely on desktop GIS platforms, limiting accessibility and real-time information sharing.

## **‎ 2.2 Application of Web Pages and Geospatial Technology in Tourism** {#‎-2.2-application-of-web-pages-and-geospatial-technology-in-tourism}

It appears that web pages have a significant impact on the tourism industry, as there is a growing number of web services and interconnected web pages with other information systems. It can be said that web pages were specifically designed for the tourism industry, and the online space serves as a reflection of the sector itself. These web pages provide various features such as audio and video presentations, the ability to organize information into logical levels and interconnections, interactive maps and plans, as well as personalized data and graphics through applications like GIS and route finders. This wide range of features makes web pages a valuable tool for numerous tourism applications (Lake, 2001).

A network is a set of linear features that are interconnected in GIS. Common examples of networks include highways, railways, city streets, rivers, transportation routes (e.g., transit, school buses, garbage collection, and mail delivery), and utility distribution systems (e.g., electricity, telephone, water supply, and sewage). Collectively, these networks form the infrastructure of modern society. 

Web GIS is the process of designing, implementing, generating and delivering maps on the World Wide Web by combining both the advantage of GIS and the internet (Ioannis, 2015). GIS integrates and relates data with spatial component and supports users to view in proper format which supports in making complex spatial decisions through visualization, interactive modelling and analysis environments. A web GIS is a GIS application made available through a common web browser. Together with the use of the World Wide Web, GIS could be further developed to allow many more people to have access to GIS functionality and to enhance community participation in planning (Nutan, 2014). Web-based GIS, an extension of Geographic Information System (GIS), consists of four major system components which include client for sending request through web browser, web server with application server for responding to the request, map server and data server (Peng and Tsou, 2003). The above four components would be integrated to develop web-based GIS portal for Gondor town and its surrounding area. Web based GIS is being one of the newest fields in Geographic Information systems for web-based map creation. Different software and technologies are used to develop in web mapping using commercial, open source and public software (Agrawal and Gupta, 2014). For Commercial purposes commercial companies develop well documented and licensed software that contain advance features but the price for that technology is high relative to open-source software. Open-source software system is developing rapidly with the involvement of large number of people and can be used free of charge by having poor documentation. Ethiopia is a land of origin and friendly people who are conscious of its historical, cultural and natural heritages (Simane and Aseres, 2016).

# **2.3 Web-GIS and Smart Tourism Systems** {#2.3-web-gis-and-smart-tourism-systems}

‎‎The emergence of Web-GIS has significantly transformed spatial information dissemination. Web-GIS allows spatial data to be accessed, queried, and visualized through web browsers without requiring specialized GIS software.

‎‎According to Peng and Tsou (2003), Web-GIS integrates GIS, internet technologies, and database systems to deliver interactive mapping services online. This development has expanded the usability of geospatial systems beyond technical experts.

‎‎The concept of smart tourism destinations has gained global attention. Buhalis and Amaranggana (2015) define smart tourism as the integration of ICT, big data, and geospatial technologies to enhance tourist experiences and destination management. Smart tourism platforms often include: Interactive maps, Real-time navigation, Online booking integration, Multimedia content, and Spatial search functionality

‎‎The World Tourism Organization (UNWTO, 2023\) emphasizes that digital transformation is critical for improving tourism competitiveness and sustainability. Web-based platforms enhance marketing visibility, data transparency, and service coordination.

‎‎Recent studies (Li & Gong, 2020\) show that Web-GIS applications in tourism improve user engagement through interactive visualization, route planning, and dynamic spatial querying. Moreover, cloud-based geospatial services enable scalable and cost-effective deployment.‎

‎‎Despite these advancements, implementation in many developing regions remains limited due to technical capacity constraints and infrastructure challenges.

‎‎**2.4 The Tourism Industry in World**

During the past few decades, tourism has emerged as one of the world's major industries, exceeding the importance of many manufacturing industries and other Services in terms of sales, employment and foreign earnings (Ajala, 2008). It is vital for many countries, due to the income generated by the consumption of goods and services by tourists, the taxes levied on businesses in the tourism industry, and the opportunity for employment in the service industries associated with tourism. These service industries include transportation, accommodation and entertainment venues, and other hospitality industry services such as spas and resorts.

Angelina 2008, used GIS for bringing the georeferenced data (spatial and non-spatial) of geographic location Zlatibor and Zlatar of her study area into digital maps. Each object is assigned to a thematic layer. Each layer combines related objects like roads, building, protected areas or watercourses. In this research the author used GIS in three types of applications such as inventory, analysis and evaluation of plan based on tourism development.

Web based GIS approach for disseminating the spatial and non-spatial tourism information of East Java Indonesia on the internet was done by (Tran, 2006). In order to achieve the objective, the researcher developed a spatial and non-spatial data base and used MYQL DBMS for storing the non-spatial data and the spatial data were stored as ESRI shape files. Finally, he develops an interactive user interface by using different web site developing programming languages and he connects the developed spatial and non-spatial data base with the website.

# **2.5 The Tourism Industry in Africa** {#2.5-the-tourism-industry-in-africa}

The tourism industry in Africa has witnessed significant improvement in terms of tourist arrivals (WTO: World Tourism Forecasting V.2). In 1950, the number of tourist arrivals was 500,000, which grew to 24,000,000 within a span of fifty years. This growth has also been reflected in the revenue generated from the tourism sector (Mesele, 2009).

As described by (Fajuyigba, 2007\) the tourism industry in Nigeria is growing, but it suffers from lack of appropriate promotion. To overcome this problem the researcher used a web-based GIS approach. In order to provide enhanced cartographic representation, developed the digital maps using Arc view GIS software. The developed maps were putted on the internet using an interactive user interface web page.

According to Chdodo et al. 2004,  one of the problems encountered in the tourism industry is the need for quick update and maintenance of the voluminous tourism data. In Zimbabwe, tourism authorities are continuously collecting data on tourist facilities. In Zimbabwe Tourism Authority, most of this information is stored in hardcopy format. Some of the information gets lost after some time. The researcher used arc view version 3.2 and visual basic programming language to overcome the problem.

# **2.6 Spatial Databases and Open-Source Geospatial Technologies** {#2.6-spatial-databases-and-open-source-geospatial-technologies}

‎‎Spatial databases are fundamental to managing large volumes of geographic data efficiently. PostgreSQL with PostGIS extension is one of the most widely used open-source spatial database systems.

‎‎PostGIS enables storage, querying, and analysis of spatial data within a relational database environment. According to Obe and Hsu (2015), PostGIS enhances data integrity, scalability, and multi-user accessibility compared to traditional shapefile-based systems.

‎‎Open-source GIS technologies such as: QGIS,  GeoServer, Leaflet, OpenLayers ‎‎have significantly reduced the cost of Web-GIS development. These technologies provide flexible, customizable, and scalable solutions suitable for academic and institutional projects.

‎‎Open-source systems are particularly advantageous for developing countries, where budget limitations restrict access to proprietary GIS software. They also encourage transparency and sustainability in system development.

‎‎However, integration of spatial databases with web interfaces requires technical expertise in web programming, server configuration, and database optimization.

# **‎ 2.7 Tourism Information Systems (TIS)** {#‎-2.7-tourism-information-systems-(tis)}

‎‎Tourism Information Systems (TIS) are designed to collect, manage, and disseminate tourism-related data. Traditional TIS often focus on textual and tabular data without strong spatial integration.

‎‎‎‎Web-based TIS improve: Destination marketing, Tourist decision-making, Institutional coordination, Data updating and maintenance.

‎‎Interactive platforms provide users with search tools, map navigation, and filtering options. Studies show that spatially enabled tourism systems enhance visitor satisfaction and planning efficiency.

‎‎However, many tourism systems in developing countries remain fragmented, with data stored across multiple agencies and lacking standardized formats.

‎**2.8 Tourism and Geospatial Applications in Ethiopia**

‎‎In Ethiopia, GIS has been applied in natural resource management, urban planning, and environmental monitoring. Tourism-related GIS studies mainly focus on: Heritage site mapping, Ecotourism potential analysis, Cultural resource inventory, and Suitability analysis.

‎‎Some project has applied GIS-based multi-criteria evaluation to identify tourism development zones. However, these studies are often limited to static map production and academic analysis.

‎‎Within East Shewa Zone, tourism resources such as lakes, cultural heritage sites, and natural landscapes have significant potential. Despite this potential, tourism information remains scattered and lacks centralized digital integration.

‎‎There is limited evidence of operational Web-GIS tourism platforms at zonal or regional levels in Ethiopia. Most tourism promotion relies on brochures, reports, and non-spatial websites.

‎‎This indicates a gap between academic GIS applications and practical, deployable Web-GIS systems.

‎**2.9 Challenges in Implementing Web-GIS in Developing Regions**

‎‎Several challenges hinder Web-GIS implementation: Limited technical capacity, Poor internet infrastructure, Budget constraints, Data standardization issues, and Institutional fragmentation.

‎‎According to UNWTO (2023), digital transformation in tourism requires coordinated policy frameworks and capacity building.

‎‎

# **3.‎ METHODOLOGY OF THE PROJECT** {#3.‎-methodology-of-the-project}

‎**3.1 Introduction**

‎‎This chapter describes the project design, project area, data sources, data collection methods, system development procedures, spatial database design, web application development, data analysis techniques, system evaluation, and ethical considerations. The methodology integrates geospatial data management, open-source Web-GIS development, and usability assessment to develop an interactive tourism information system.

# **‎ 3.2 Description of the Project Area** {#‎-3.2-description-of-the-project-area}

‎‎The project will be conducted in East Shewa Zone, located in Oromia Region, Ethiopia. The zone is characterized by diverse tourism resources including lakes, cultural heritage sites, landscapes, and recreational areas.

‎‎Geographically, the area includes: Rift Valley lakes, Cultural and historical sites, Natural landscapes, urban centers. ‎‎The project area is selected by the Oromia Tourism Commission (OTC) due to: ‎High tourism potential, Lack of centralized geospatial tourism database, and Growing need for digital tourism promotion.

**‎**

Location map of the project area 

![][image1]

**Figure 1:** Location map of the project area

 **3.3 Project Design**

‎‎This project shall adopt a design and development approach combined with applied spatial analysis.‎

‎The project design consists of: data collection (spatial and non-spatial), spatial database design and implementation, Web-GIS application development, spatial analysis, system integration, testing and validation.

‎‎The project follows a structured workflow: Problem identification, Data acquisition, Database modeling, System architecture design, Application development, Testing and validation.

‎‎**3.4 Data Sources**

‎‎Both primary and secondary data sources will be used.

‎‎**Primary Data:** ‎‎Primary data will be collected through:‎ GPS field survey of tourist attraction sites, Structured interviews with tourism officers, Photographic documentation, and Field observation.

‎‎Data required include: Geographic coordinates (latitude/longitude) of each site, Site name and Description, Type/category, Accessibility information, and Available facilities like: Hotels, fuel stations, bank, etc.

‎**Secondary Data**

‎‎Secondary data will be obtained from: Zonal tourism office, Regional tourism bureau, Administrative boundary datasets, Open-source spatial datasets, Satellite imagery, and others.

‎‎These data will be used for base map preparation and spatial reference.

‎**3.5 Data Collection Methods**

The project shall employ hybrid data collection methods including extracting required data such as road networks and public facilities from satellite imagery and Orthophotos, field survey, interview with tourism experts, document review, and more.


‎‎**3.5.1 Field Survey**

‎‎A handheld GPS device will be used to collect precise geographic coordinates of tourism sites and surrounding public facilities like: locations of fuel stations, bank, police stations, Hotels or recreational centers, and other public facilities required for tourism activities. Data validation will be conducted through repeated measurements where necessary.

‎‎**3.5.2 Interview Method**

‎‎Semi-structured interviews will be conducted with: Tourism experts, Local administrators, and Cultural heritage officers. ‎‎The interviews will focus on tourism challenges, data gaps, and system requirements.

‎**3.5.3 Document Review**

‎‎Relevant policy documents, tourism reports, and previous project will be reviewed to understand existing tourism information systems.

# **‎ 3.6 Data preprocessing**  {#‎-3.6-data-preprocessing}

‎‎Data preprocessing involves: ‎‎Coordinate transformation from the global WGS 84 to the local coordinate system or UTM zone 37N, re-projection of the spatial data coordinates from Geographic to projected coordinate system to make compatible with spatial data from other sources like satellite image or orthophotos, i.e. making the same spatial reference framework for all spatial data of the project area, ‎digitization of surrounding public facilities like: road networks, existing fuel stations, banks, police stations, etc. which are required form tourism activities, Data editing/cleaning, attribute standardization, ‎removal of duplicates, ‎topological correction.

Software required include: ‎‎QGIS, ‎PostgreSQL/PostGIS, ‎Microsoft word, Excel, Etc.

‎‎In other words, all spatial data of the project area will be converted into compatible formats and projected to the appropriate coordinate reference system (WGS 84 / UTM Zone 37N).

‎

**3.7 Spatial Database Design**

‎‎**3.7.1 Conceptual Database Design**

‎‎An Entity-Relationship (ER) model will be developed to define relationships between: ‎Tourist sites, ‎Categories, ‎Administrative boundaries, ‎Road networks, and existing public ‎Facilities.

‎**3.7.2 Logical Database Design**

‎‎The logical schema will be created using PostgreSQL with PostGIS extension. ‎‎Main tables include:  ‎‎tourist sites, ‎categories, ‎roads, ‎districts, and ‎surrounding public facilities. Each table will contain primary keys and spatial geometry fields.

# **‎‎‎ 3.7.3 Physical Database Implementation** {#‎‎‎-3.7.3-physical-database-implementation}

‎‎The database will be implemented using:

‎- PostgreSQL with PostGIS: because we plan to use relational database with spatial extensions to handle geometries. Their combination also allows using spatial indexing and will be applied to improve query performance.

# **‎‎ 3.8 System Architecture Design** {#‎‎-3.8-system-architecture-design}

‎‎The system follows a three-tier architecture: ‎1. The frontend User interface (Presentation Layer): ‎Web interface (HTML, CSS, JavaScript), ‎2. The backend Application Layer: ‎Web server and GIS server (GeoServer), and ‎3. Database Layer: ‎PostgreSQL with PostGIS spatial database. Figure 1 illustrates the system architecture.

‎![][image2]

**‎Figure 2:** Flowchart of system architecture

The system enables: Spatial data visualization, Query processing, Map interaction, and Data retrieval.

‎**3.9 Web-GIS Application Development**

‎‎We plan to develop an interactive user interface, where the system administrators and the end-users can easily applies for their purpose.  The Web-GIS platform will be developed using open-source technologies: Leaflet (interactive map library), and GeoServer (map server),  HTML/CSS/JavaScript (frontend). This web application plays a two major role as interactive administrative dashboard and end-user access point. 

| Layers | Component | Description |
| :---- | :---- | :---- |
| Frontend | React.js / Vue.js \+ Leaflet.js | The interactive map interface users interact with it. |
| Backend | Node.js / Python (Django) | Handles API requests and logic (e.g., "Find sites within 10km"). |
| Database | PostgreSQL \+ PostGIS | A relational database with spatial extensions to handle geometries. |

# **‎‎ 3.9.1 Core Functionalities** {#‎‎-3.9.1-core-functionalities}

‎‎The system provides: Interactive map display, Search by site name or category, Attribute query, Popup information display, Route visualization, Zoom and pan tools. Figure 2 illustrates the Conceptual Framework Diagram of the project.

‎

‎![][image3]

**Figure 3: proposed Conceptual Framework Diagram**

**3.10 Spatial Analysis Techniques**

‎‎The following spatial analyses will be performed:

3.10.1 Proximity and Buffer Analysis

‎‎This is the most common technique for tourism. It creates a zone of a specific distance around a geographic feature. It used to determine proximity of tourism sites to roads and urban centers, plus, it helps to measure distances between tourism attractions and supporting facilities.

‎3.10.2 Accessibility Analysis

‎          Unlike simple straight-line distance, network analysis calculates distances based on the actual road infrastructure of East Shewa. Therefore, Network analysis will be conducted to evaluate travel routes and distances.

‎**3.11 System Testing and Validation**

‎The project system validation shall involve: functional testing, Performance testing, and Usability evaluation.

‎**Functional Testing**

‎‎ Functional Testing is required to ensure that: Map layers loaded correctly, Queries return accurate results, and spatial analysis functions operate properly.

**Usability Evaluation**

‎‎A group of users (tourism experts and stakeholders) will evaluate the system using a structured questionnaire. Evaluation criteria may include: Ease of use, Response time, Clarity of interface, Accuracy of information, and others.

‎‎‎‎**3.12 Ethical Considerations**

‎‎Ethical considerations are required for the project to ensure: Proper acknowledgment of data sources, Permission from tourism offices, Confidentiality of interview responses, and Non-commercial use of the collected data.

# **3.13 Required data and material** {#3.13-required-data-and-material}

**Table 1:** Required data and material

| S.no. | Required material | Quantity | Description |
| :---: | ----- | ----- | ----- |
| 1 | Hand GNSS/GPSAndroid mobile Phone  | with standard application required for collecting positional information, attribute data and photographing. | Required for collecting spatial and non-spatial data required for tourism activities. |
| 2 | Car  | 1 car for 60 days to be provided by the university | ASTU, for supervision, visiting site and data validation |
| 3 | GIS soft ware and QGIS  | 1 | For spatial database development |
| 4 | High resolution satellite images and/or orthophotos  | The project area images | \<= 0.5 resolution, for extracting road networks, surrounding public facilities required for tourism activities,  |

# 

# **3.13 Project Work Plan and cost breakdown** {#3.13-project-work-plan-and-cost-breakdown}

**Table 2:** List of tourist attraction sites in east Shewa zone (Source: East Shewa Tourism office, 2018\)

|  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| ----- | :---- | ----- | ----- | ----- | ----- | ----- | ----- | :---- | :---- | :---- | :---- | :---- | :---- | :---- | :---- | :---- |
|  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| **Lak** | **Name of tourist attraction sites** | **Location** |  |  | **Distance in km.** |  |  |  |  |  |  |  |  |  |  |  |
|  |  | **Zone** | **Wereda** | **Kebele** | **From Addis Abeba** | **From Adama** | **From the Wereda** |  |  |  |  |  |  |  |  |  |
| **1** | **Lojii Haroo Basaqaa** | **Sh/Bahaa** | **Mataharaa** | **Matahaaraa 01** | **196** | **96** | **1** |  |  |  |  |  |  |  |  |  |
| 2 | Hara Basaqaa | **“** | Fantaallee  | ‘’ | 196 | 96 | 1 |  |  |  |  |  |  |  |  |  |
| 3 | Paarkii B/Awaash | **‘’** | **“** | \- | 230 | 130 | 27 |  |  |  |  |  |  |  |  |  |
| 4 | Holqa Hoomaa waraabessaa | **‘’** | **‘’** | \- | 187 | 87 | 13 |  |  |  |  |  |  |  |  |  |
| 5 | Loojii Beenuunaa | **“** | **‘’** |   | 195 | 95 | 5 |  |  |  |  |  |  |  |  |  |
| 6 | Tulluu Fantaallee | **“** | **“** | Dheebitii fi Harooqarsaa | 230 | 130 | 30 |  |  |  |  |  |  |  |  |  |
| **7** | **TulluuCuqqaalaa** | **‘’** | **L/Cuqqaalaa** | **\-** | ** ** | **\-** | **87** |  |  |  |  |  |  |  |  |  |
| 8 | HolqaRoggeeGodeettii | **‘’** | “ | Ganada Roggee  | 160 | 80 | 8 |  |  |  |  |  |  |  |  |  |
| 9 | Holqa Wanbar | **“** | ‘’ | Ganda Wanbar | 165 | 95 | 12 |  |  |  |  |  |  |  |  |  |
| 10 | Tulluu Ilmoo Cuqqaala | **“** | ‘’ | Gan Ilmoo Cuq | 180 | 100 | 18 |  |  |  |  |  |  |  |  |  |
| **11** | **GaaraBooraa** | **‘’** | **Booraa** | **J/Booraa** | **168** | **68** | **12.5** |  |  |  |  |  |  |  |  |  |
| 12 | GaafarsaKormaa | **‘’** | “ | M/Bari | 146 | 46 | 10 |  |  |  |  |  |  |  |  |  |
| 13 | HolqaMaramiiBooraa | **“** | “ | J/Booraa | 165 | 68 | 12.5 |  |  |  |  |  |  |  |  |  |
| 14 | HoraHulluuqa | **“** | “ | D/Lamaa | \- | 77 | 21 |  |  |  |  |  |  |  |  |  |
| 16 | GaaraGaachanani | **‘’** | “ | J/Booraa | 160 | 68.5 | 12.5 |  |  |  |  |  |  |  |  |  |
| 17 | GaaraBaarrichaa | **‘’** | **“** | B/Dhabaa | 155 | 65 | 9 |  |  |  |  |  |  |  |  |  |
| 18 | Loojii Mi’aa Gafarsaa | **“** | **‘’** | M/Baii | 155 | 65 | 8 |  |  |  |  |  |  |  |  |  |
| **19** | **Dhakaamormaa**  | **“** | **Gumbichuu** | **M/Goraa** | **45** | **90** | **8** |  |  |  |  |  |  |  |  |  |
| 20 | HolqaGirmii | **‘’** | **“** | Garmaamii | 150 | 102 | 12 |  |  |  |  |  |  |  |  |  |
| 21 | HolqaXaaliyaanii | **‘’** | **“** | Girmii | 145 | 90 | 1 |  |  |  |  |  |  |  |  |  |
| 22 | HolqaAbbaaTaklee | **“** | **“** | Bu’ii |   | \- | \- |  |  |  |  |  |  |  |  |  |
| 23 | HolqaSholaa Manzee | **“** | **“** | Dihoom Caffee |   | \- | \- |  |  |  |  |  |  |  |  |  |
| 23 | Tulluu Farraa | **‘’** | ‘’ | Ganda T/Farraa | 125 | 140 | 30 |  |  |  |  |  |  |  |  |  |
| **24** | **Hara kiilolee**  | **‘’** | **Ada’aa** | **Hiddii** | **62** | **62** | **12** |  |  |  |  |  |  |  |  |  |
| 25 | Tulluu Dukkaniitii | **“** | ‘’ | \- | 60 | 63 | 15 |  |  |  |  |  |  |  |  |  |
|   | Tulluu fi holqaErar | **“** | “ | “ | 65 | 68 | 15 |  |  |  |  |  |  |  |  |  |
| **26** | **Holqa Finca’aa maariyaam** | **‘’** | **Lumee** | **Dhu. B** | **85** | **44** | **24** |  |  |  |  |  |  |  |  |  |
| 27 | Hara Qooqaa | **‘’** | “ | Qooqaa nagoo | 143 | 43 | 18 |  |  |  |  |  |  |  |  |  |
| 28 | Fincaa’aa  laga Mojoo | **“** | ‘’ | \- | 70 | 35 | 3 |  |  |  |  |  |  |  |  |  |
| 29 | Bosona Sinqee Aayyoo | **“** | ‘’ | Xaddee | 130 | 33 | 8 |  |  |  |  |  |  |  |  |  |
| **30** | **XabalaDoonii** | **‘’** | **Boosat** | **\-** | **133** | **33** | **8** |  |  |  |  |  |  |  |  |  |
| 31 | Bishaan hoo’aagarrii – billaachaa | **‘’** | “ | \- | 133 | 33 | 8 |  |  |  |  |  |  |  |  |  |
| 32 | GaaraBoosat | **“** | “ | Ganda buttaa | 137 | 37 | 12 |  |  |  |  |  |  |  |  |  |
| 33 | Boosat karratorbaa | **“** | “ | Ganda buttaa | 137 | 37 | 12 |  |  |  |  |  |  |  |  |  |
| 34 | BosonaButtaaDaalachaGadaa | **‘’** | “ | Ganda buttaa | 135 | 35 | 10 |  |  |  |  |  |  |  |  |  |
| 35 | Bosona Hara Baatee | **‘’** | “ | Ganda harabaatee | 135 | 35 | 10 |  |  |  |  |  |  |  |  |  |
| 36 | Min parkii Biyyoo Bisiqqee | **“** | ‘’ | Ganda Biyyoo | 110 | 35 | 6 |  |  |  |  |  |  |  |  |  |
| **37** | **Hara Dambal** | **“** | **ATJK** | **\-** | **113** | **1** | **\-** |  |  |  |  |  |  |  |  |  |
| 38 | Hara Laangaanoo | **‘’** | **“** | Habulee baasumaa | 158 | 132 | 42 |  |  |  |  |  |  |  |  |  |
| 39 | Hara Abijaataa | **‘’** | **“** | Ganda  dasta abijaataa | 157 | 138 | 52 |  |  |  |  |  |  |  |  |  |
| 40 | GaaraGadamootaa | **“** | **“** | \- | 171 | 71 | 5 |  |  |  |  |  |  |  |  |  |
| 41 | GaaraAluutoo | **“** | **“** |  Habulee baasumaa | 158 | 132 | 42 |  |  |  |  |  |  |  |  |  |
| 42 | AdaamiiTulluu | **‘’** | **“** | \- | 160 | 25 | 105 |  |  |  |  |  |  |  |  |  |
| **43** | **OdaaTuutaa** | **‘’** | **Dugdaa** | **Baqalee girisaa** | **186** | **86** | **6 km** |  |  |  |  |  |  |  |  |  |
| 44 | Loojii Liiban | **“** | **‘’** | ‘’ | 145 | 82- | 5 |  |  |  |  |  |  |  |  |  |
| 45 | Riqicha Abbaa Saamuel | **“** | Aqaaqii | Ganda A/Samuel | 40 | 60 | 15 |  |  |  |  |  |  |  |  |  |
| 46 | Holqa Nadheenii | **‘’** | **“** | ‘’ | 50 | 65 | 20 |  |  |  |  |  |  |  |  |  |
| **47** | Odaa Nabee | **‘’** | **‘’** | **‘’** | 60 | 60 | 5 |  |  |  |  |  |  |  |  |  |

**Table 3:** Work plan of the Project 

|  No |  Activities to be accomplished | Active period of activity  1 year  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| :---- | :---- | ----- | :---- | :---- | :---- | :---- | :---- | :---- | :---- | :---- | :---- | :---- | :---- | :---- | :---- | :---- | :---- | :---- | :---- | :---- | :---- | :---- | :---- | ----- |
| 1 | Proposal development and approval |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| 2 | Literature review |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| 3 | Requirement analysis and system design |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| 4 | Data collection (spatial and non-spatial) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| 5 | Spatial data processing & validation |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| 6 | Data base design and implementation (PostGIS) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| 7 | Web-GIS development |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| 8 | User interface design |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| 9 | System integration |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| 10 | Testing and evaluation |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| 11 | User training & deployment |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| 12 | Report writing & submission |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |

## 

**Table 4:** Estimated cost breakdown of the project

4. 1\. Cost breakdown for Data collectors

| S.no. | Maqaa Hawwataa Turiizimii | Iddoo itti argamu |  |  | Fageenya irratti argamu km. |  |  | no.of days | no. of Personnel | Per-diem (ETH Birr) | Total | Remark |
| :---: | ----- | ----- | ----- | ----- | ----- | ----- | ----- | :---: | :---: | :---: | ----- | ----- |
|  |  | **Godina** | **Aanaa** | **Ganda** | **Finfinnee irraa** | **Adaamaa irraa** | **Aanaa irraa** |  |  |  |  |  |
| **1** | **Lojii Haroo Basaqaa** | **Sh/Bahaa** | **Mataharaa** | **Matahaaraa 01** | **196** | **96** | **1** | **3** | **2** | 800 | 4800 | Agreement |
| 2 | Hara Basaqaa | **"** | Fantaallee  | ‘’ | 196 | 96 | 1 | **3** | **2** | 800 | 4800 | " |
| 3 | Paarkii B/Awaash | **"** | **"** | \- | 230 | 130 | 27 | **3** | **2** | 800 | 4800 | " |
| 3 | Holqa Hoomaa waraabessaa | **"** | **"** | \- | 187 | 87 | 13 | **3** | **2** | 800 | 4800 | " |
| 4 | Loojii Beenuunaa | **"** | **"** |   | 195 | 95 | 5 | **3** | **2** | 800 | 4800 | " |
| 5 | Tulluu Fantaallee | **"** | **"** | Dheebitii fi Harooqarsaa | 230 | 130 | 30 | **3** | **2** | 800 | 4800 | " |
| **6** | **Tulluu Cuqqaalaa** | **‘’** | **L/Cuqqaalaa** | **\-** | ** ** | **\-** | **87** | **3** | **2** | 800 | 4800 | " |
| 7 | HolqaRoggeeGodeettii | **‘’** | “ | Ganada Roggee  | 160 | 80 | 8 | **3** | **2** | 800 | 4800 | " |
| 8 | Holqa Wanbar | **“** | ‘’ | Ganda Wanbar | 165 | 95 | 12 | **3** | **2** | 800 | 4800 | " |
| 10 | Tulluu Ilmoo Cuqqaala | **“** | ‘’ | Gan Ilmoo Cuq | 180 | 100 | 18 | **3** | **2** | 800 | 4800 | " |
| **11** | **GaaraBooraa** | **‘’** | **Booraa** | **J/Booraa** | **168** | **68** | **12.5** | **3** | **2** | 800 | 4800 | " |
| 12 | GaafarsaKormaa | **‘’** | “ | M/Bari | 146 | 46 | 10 | **3** | **2** | 800 | 4800 | " |
| 13 | HolqaMaramiiBooraa | **“** | “ | J/Booraa | 165 | 68 | 12.5 | **3** | **2** | 800 | 4800 | " |
| 14 | HoraHulluuqa | **“** | “ | D/Lamaa | \- | 77 | 21 | **3** | **2** | 800 | 4800 | " |
| 15 | GaaraGaachanani | **‘’** | “ | J/Booraa | 160 | 68.5 | 12.5 | **3** | **2** | 800 | 4800 | " |
| 16 | GaaraBaarrichaa | **‘’** | **“** | B/Dhabaa | 155 | 65 | 9 | **3** | **2** | 800 | 4800 | " |
| 17 | Loojii Mi’aa Gafarsaa | **“** | **‘’** | M/Baii | 155 | 65 | 8 | **3** | **2** | 800 | 4800 | " |
| 18 | **Dhakaamormaa**  | **“** | **Gumbichuu** | **M/Goraa** | **45** | **90** | **8** | **3** | **2** | 800 | 4800 | " |
| 19 | Holqa Girmii | **‘’** | **“** | Garmaamii | 150 | 102 | 12 | **3** | **2** | 800 | 4800 | " |
| 20 | Holqa Xaaliyaanii | **‘’** | **“** | Girmii | 145 | 90 | 1 | **3** | **2** | 800 | 4800 | " |
| 21 | Holqa AbbaaTaklee | **“** | **“** | Bu’ii |   | \- | \- | **3** | **2** | 800 | 4800 | " |
| 22 | Holqa Sholaa Manzee | **“** | **“** | Dihoom Caffee |   | \- | \- | **3** | **2** | 800 | 4800 | " |
| 23 | Tulluu Farraa | **‘’** | ‘’ | Ganda T/Farraa | 125 | 140 | 30 | **3** | **2** | 800 | 4800 | " |
| 24 | **Hara kiilolee**  | **‘’** | **Ada’aa** | **Hiddii** | **62** | **62** | **12** | **3** | **2** | 800 | 4800 | " |
| 25 | Tulluu Dukkaniitii | **“** | ‘’ | \- | 60 | 63 | 15 | **3** | **2** | 800 | 4800 | " |
| 26 | Tulluu fi holqaErar | **“** | “ | “ | 65 | 68 | 15 | **3** | **2** | 800 | 4800 | " |
| 27 | **Holqa Finca’aa maariyaam** | **‘’** | **Lumee** | **Dhu. B** | **85** | **44** | **24** | **3** | **2** | 800 | 4800 | " |
| 28 | Hara Qooqaa | **‘’** | “ | Qooqaa nagoo | 143 | 43 | 18 | **3** | **2** | 800 | 4800 | " |
| 29 | Fincaa’aa  laga Mojoo | **“** | ‘’ | \- | 70 | 35 | 3 | **3** | **2** | 800 | 4800 | " |
| 30 | Bosona Sinqee Aayyoo | **“** | ‘’ | Xaddee | 130 | 33 | 8 | **3** | **2** | 800 | 4800 | " |
| 31 | **XabalaDoonii** | **‘’** | **Boosat** | **\-** | **133** | **33** | **8** | **3** | **2** | 800 | 4800 | " |
| 32 | Bishaan hoo’aagarrii – billaachaa | **‘’** | “ | \- | 133 | 33 | 8 | **3** | **2** | 800 | 4800 | " |
| 33 | GaaraBoosat | **“** | “ | Ganda buttaa | 137 | 37 | 12 | **3** | **2** | 800 | 4800 | " |
| 34 | Boosat karratorbaa | **“** | “ | Ganda buttaa | 137 | 37 | 12 | **3** | **2** | 800 | 4800 | " |
| 35 | BosonaButtaaDaalachaGadaa | **‘’** | “ | Ganda buttaa | 135 | 35 | 10 | **3** | **2** | 800 | 4800 | " |
| 36 | Bosona Hara Baatee | **‘’** | “ | Ganda harabaatee | 135 | 35 | 10 | **3** | **2** | 800 | 4800 | " |
| 37 | Min parkii Biyyoo Bisiqqee | **“** | ‘’ | Ganda Biyyoo | 110 | 35 | 6 | **3** | **2** | 800 | 4800 | " |
| 38 | **Hara Dambal** | **“** | **ATJK** | **\-** | **113** | **1** | **\-** | **3** | **2** | 800 | 4800 | " |
| 39 | Hara Laangaanoo | **‘’** | **“** | Habulee baasumaa | 158 | 132 | 42 | **3** | **2** | 800 | 4800 | " |
| 40 | Hara Abijaataa | **‘’** | **“** | Ganda  dasta abijaataa | 157 | 138 | 52 | **3** | **2** | 800 | 4800 | " |
| 41 | GaaraGadamootaa | **“** | **“** | \- | 171 | 71 | 5 | **3** | **2** | 800 | 4800 | " |
| 42 | GaaraAluutoo | **“** | **“** |  Habulee baasumaa | 158 | 132 | 42 | **3** | **2** | 800 | 4800 | " |
| 43 | AdaamiiTulluu | **‘’** | **“** | \- | 160 | 25 | 105 | **3** | **2** | 800 | 4800 | " |
| 44 | **OdaaTuutaa** | **‘’** | **Dugdaa** | **Baqalee girisaa** | **186** | **86** | **6 km** | **3** | **2** | 800 | 4800 | " |
| 45 | Loojii Liiban | **“** | **‘’** | ‘’ | 145 | 82- | 5 | **3** | **2** | 800 | 4800 | " |
| 46 | Riqicha Abbaa Saamuel | **“** | Aqaaqii | Ganda A/Samuel | 40 | 60 | 15 | **3** | **2** | 800 | 4800 | " |
| 47 | Holqa Nadheenii | **‘’** | **“** | ‘’ | 50 | 65 | 20 | **3** | **2** | 800 | 4800 | " |
| 48 | Odaa Nabee | **‘’** | **‘’** | **‘’** | 60 | 60 | 5 | **3** | **2** | 800 | 4800 | " |
|   | **Total in Birr** |  |  |  |  |  |  |  |  |  | **230,400** |   |

   **4.2** **Cost breakdown for Key personnel**

| S.no | Descriptions | Quantity | Unit cost in ETB | Total Cost in ETB | Remark |
| ----- | :---- | :---- | :---- | ----- | :---- |
| 1 | Payment for Tour Guide/Team Leaders for each wereda (1 for each of the 12 Weredas) (0ne expert for 8 hours per day) | 12 person x 8 days x200birr x 8hr | 200 per hour | 153600 | Agreement |
| 2 | Payment Data labelling and annotator  experts (0ne expert for 8 hours per day) | 6 person x 10 days x 200birr x 8hr | 200 per hour | 96,000 | Agreement |
|  |  |  |  |  |  |
| 3 | Payment for translators of descriptions of each site (From Afan Oromo to Amharic and English) (0ne expert for 8 hours per day for 20 days) | 2 person x 20 days x 200 birr x 8hr | 200 per hour | 64,000 | Agreement |
|  |  |  |  |  |  |
|  |  |  |  |  |  |
|  | **Per-diem for project imitators** |  |  |  |  |
| **S.no** | **Descriptions** | **Quantity** | **Unit cost in ETB** | **Total Cost in ETB** | **Remark** |
| 1 | Per-diem for PI and Co-PI (Visiting the 47 tourist attraction sites, site verification, interview with concerned officials ) and supervision for data collector | 1 person x 1407 x 47 days (1 day for each site) | 1407 per day | 66129 |   |
| **Total cost in Birr \=** |  |  |  | **379,729** |   |

   

**4.3 Cost breakdown for other expenses**

| S.no. | Descriptions | No. of days | Unit price/day | Total price | Remark |
| ----- | :---- | ----- | ----- | ----- | :---- |
| 1 | Public transportation | 30 | 500 | 15000 | Receipt |
| 2 | Local transportation | 30 | 1500 | 45000 | Agreement |
| 3 | Stationary material, Plotting,  printing, and related | \_ | \_ | 30000 | Receipt |
| 4 | Progress report and Focused group discussion (Refreshments \+ Lunch) for 20 participants | 1 | 2000 | 40000 | Agreement |
| 5 | Final Validation work shop (Refreshments \+ Lunch)  for 20 participants | 1 | 2000 | 40000 | Agreement |
|  |  |  | **Sub-Total \=** | **170000** |   |

**Summary**

| 1 | Cost for Data collection | 230,400 |
| ----- | :---- | ----: |
| 2 | Payment for Key personnel | 379,729 |
| 3 | Other expenses | 170,000 |
|   | **Grand Total cost in Birr** | **780,129** |

# **References ‎** {#references-‎}

‎ Africa Travel & Tourism Association. (2019). An analysis of Africa's tourism market        for

         Retrieved from Africa Travel & Tourism Association.

Ashenafi, T. (2016). The Historic Route in Ethiopian Tourism Development. *African Journal of Hospitality, Tourism and Leisure, 2016; 5\.*  
Bahaire, T., & Elliott-White, M. (1999). The application of GIS in sustainable tourism planning. Journal of Sustainable Tourism.

‎‎Buhalis, D., & Amaranggana, A. (2015). Smart tourism destinations. Information and Communication Technologies in Tourism.

‎‎Chang, G. (2019). Application of GIS in tourism management. Journal of Tourism Project.

‎‎Li, Y., & Gong, J. (2020). Web-based GIS for tourism information systems. ISPRS International Journal of Geo-Information.

‎‎Longley, P., Goodchild, M., Maguire, D., & Rhind, D. (2015). Geographic Information Systems and Science.

‎‎Malczewski, J. (2004). GIS-based multi-criteria decision analysis. International Journal of Geographical Information Science.

‎‎Obe, R., & Hsu, L. (2015). PostGIS in Action. Manning Publications.

‎‎Peng, Z., & Tsou, M. (2003). Internet GIS. Wiley.

‎Tekabe, (2016)   Challenges   and   Prospectus   of   Ethiopian   Tourism   Industry, *International Journal of Scientific and Research, Volume 6 Publications [http://www.ijsrp.org](http://www.ijsrp.org/) (Date: 26.10.2016).*  
‎‎Werthner, H., & Klein, S. (1999). Information technology and tourism. Springer. 

United Nations World Tourism Organization. (2010) UNWTO Tourism Highlights.  
UNWTO (2023). Digital transformation in tourism. World Tourism Organization.

11\. THE UNDERSIGNED AGREES TO ACCEPT RESPONSIBILITY FOR SCIENTIFIC AND THE TECHNICAL APPLICATION OF THIS COMMUNITY SERVICE PROJECT, THE PROVISION OF THE REQUIRED PRORGRESS REPORT AND THE PRESENTATION OF THE FINAL REPORT AS REQUIRED.

# **PROJECT INITIATOR** {#project-initiator}

## **NAME	RESPONSIBILITY	SIGNATURE	DATE** {#name-responsibility-signature-date}

1\.

| 2\. |  |  |  |
| :---- | :---- | :---- | :---- |
| **REVIEWER’S APPROVAL NAME** |  **POSITION** |  **SIGNATURE** |  **DATE** |
| 1\. |  |  |  |
| 2\. |  |  |  |

HEAD OF THE DEPARTMENT	SIGNATURE	DATE

SCHOOL DEAN/ASSOC. DEAN	SIGNATURE	DATE

DEAN OF THE SCHOOL	SIGNATURE	DATE

**Approval:** For CSTT Office Use

# **Amount of Approved Budget:** {#amount-of-approved-budget:}

| NAME | POSITION | SIGNATURE | DATE |
| :---- | :---- | :---- | :---- |
| 1\. | Assoc. Dean, CSTT |  |  |
|  2\. |  Dean, RPTT |   |   |
|  3\. |  VP for R \&TT |   |   |
